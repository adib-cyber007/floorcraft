import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { WebSocket } from 'ws';

let child;
let base;

before(async () => {
  child = spawn(process.execPath, [fileURLToPath(new URL('./index.mjs', import.meta.url))], {
    env: { ...process.env, PORT: '0', FLOORCRAFT_DB: ':memory:' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const [line] = await once(child.stdout, 'data');
  base = String(line).match(/http:\/\/[\d.:]+/)[0];
});
after(() => child.kill());

async function api(method, path, token, body) {
  const res = await fetch(`${base}/api/projects${path}`, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

async function setup(id) {
  const owner = (await api('POST', `/${id}/claim`)).body.token;
  await api('PUT', `/${id}`, owner, { project: { name: 'Plan' } });
  const invite = async (role) => (await api('POST', `/${id}/invites`, owner, { role })).body.token;
  return { owner, invite };
}

async function join(room, token) {
  const ws = new WebSocket(`${base.replace('http', 'ws')}/ws`);
  await once(ws, 'open');
  ws.send(JSON.stringify({ type: 'join', room, token, name: 'Guest' }));
  return ws;
}

test('a project can be claimed only once', async () => {
  const { owner } = await setup('once');
  assert.ok(owner);
  assert.equal((await api('POST', '/once/claim')).status, 403);
});

test('requests without a valid token are rejected', async () => {
  const { owner } = await setup('private');
  const other = await setup('other');
  for (const token of [undefined, 'owner.forged', other.owner, owner.replace('owner', 'edit'), 'toString.x']) {
    assert.equal((await api('GET', '/private', token)).status, 401);
    assert.equal((await api('PUT', '/private', token, { project: { name: 'Hacked' } })).status, 401);
  }
  assert.equal((await api('GET', '', owner)).status, 400);
  assert.equal((await api('GET', '/private', owner)).body.project.name, 'Plan');
});

test('each role can do only what it allows', async () => {
  const { owner, invite } = await setup('roles');
  const [view, comment, edit] = await Promise.all(['view', 'comment', 'edit'].map(invite));
  const status = async (token) => [
    (await api('GET', '/roles', token)).status,
    (await api('POST', '/roles/comments', token, { text: 'hi' })).status,
    (await api('PUT', '/roles', token, { project: { name: 'Plan' } })).status,
    (await api('POST', '/roles/invites', token, { role: 'view' })).status,
    (await api('DELETE', '/roles', token)).status,
  ];
  assert.deepEqual(await status(view), [200, 403, 403, 403, 403]);
  assert.deepEqual(await status(comment), [200, 201, 403, 403, 403]);
  assert.deepEqual(await status(edit), [200, 201, 200, 201, 403]);
  assert.equal((await api('POST', '/roles/invites', owner, { role: 'owner' })).status, 400);
  assert.equal((await api('DELETE', '/roles', owner)).status, 200);
});

test('a comment cannot overwrite one in another project', async () => {
  const a = await setup('cmt-a');
  const b = await setup('cmt-b');
  await api('POST', '/cmt-a/comments', a.owner, { id: 'c1', text: 'original' });
  await api('POST', '/cmt-b/comments', b.owner, { id: 'c1', text: 'hijacked' });
  const { comments } = (await api('GET', '/cmt-a/comments', a.owner)).body;
  assert.deepEqual(comments.map((c) => c.text), ['original']);
});

test('live rooms reject bad invites and ignore edits from viewers', async () => {
  const { owner, invite } = await setup('live');
  const bad = await join('live', 'view.forged');
  assert.equal((await once(bad, 'close'))[0], 4401);

  const viewer = await join('live', await invite('view'));
  const welcome = JSON.parse(String((await once(viewer, 'message'))[0]));
  assert.equal(welcome.role, 'view');
  assert.equal(welcome.project.name, 'Plan');
  viewer.send(JSON.stringify({ type: 'project_update', project: { name: 'Hacked' } }));
  viewer.close();
  await once(viewer, 'close');
  assert.equal((await api('GET', '/live', owner)).body.project.name, 'Plan');

  const editor = await join('live', await invite('edit'));
  await once(editor, 'message');
  editor.send(JSON.stringify({ type: 'project_update', project: { name: 'Edited' } }));
  editor.close();
  await once(editor, 'close');
  assert.equal((await api('GET', '/live', owner)).body.project.name, 'Edited');
});

test('a malformed join closes the connection without stopping the server', async () => {
  const { invite } = await setup('malformed');
  const uncoercible = { toString: 1, valueOf: 1 };
  const bad = await join(uncoercible, 'view.x');
  assert.equal((await once(bad, 'close'))[0], 4401);
  const next = await join('malformed', await invite('view'));
  assert.equal(JSON.parse(String((await once(next, 'message'))[0])).role, 'view');
  next.close();
});

test('large files are stored once, delivered before the plan, and removed when unused', async () => {
  const { owner, invite } = await setup('files');
  const id = 'a'.repeat(32);
  const data = 'data:image/png;base64,AAAA';
  const withFile = { name: 'Plan', snapshots: [{ dataUrl: `asset:${id}` }] };
  const inbox = async (token) => {
    const ws = await join('files', token);
    const messages = [];
    ws.on('message', (raw) => messages.push(JSON.parse(String(raw))));
    const until = async (type) => {
      while (!messages.some((m) => m.type === type)) await once(ws, 'message');
      return messages;
    };
    await until('welcome');
    return { ws, until, send: (msg) => ws.send(JSON.stringify(msg)) };
  };

  const viewer = await inbox(await invite('view'));
  viewer.send({ type: 'asset', id: 'b'.repeat(32), data });
  const editor = await inbox(owner);
  editor.send({ type: 'asset', id, data });
  editor.send({ type: 'project_update', project: withFile });
  const seen = (await viewer.until('project_sync')).filter((m) => ['asset', 'project_sync'].includes(m.type));
  assert.deepEqual(seen.map((m) => m.type), ['asset', 'project_sync']);
  assert.equal(seen[1].project.snapshots[0].dataUrl, `asset:${id}`);

  const late = await inbox(owner);
  assert.deepEqual((await late.until('welcome')).slice(0, 2).map((m) => m.type), ['asset', 'welcome']);
  assert.equal((await api('GET', '/files', owner)).body.project.snapshots[0].dataUrl, data);

  editor.send({ type: 'asset', id, data: `${data}BBBB` });
  editor.send({ type: 'project_update', project: { name: 'Plan' } });
  while (!(await viewer.until('project_sync')).some((m) => m.type === 'project_sync' && !m.project.snapshots)) {
    await once(viewer.ws, 'message');
  }
  const received = (await viewer.until('asset')).filter((m) => m.type === 'asset');
  assert.deepEqual(received.map((m) => m.data), [data]);

  const afterRemoval = await inbox(owner);
  assert.equal((await afterRemoval.until('welcome')).some((m) => m.type === 'asset'), false);
  editor.send({ type: 'project_update', project: withFile });
  const restored = (await afterRemoval.until('project_sync')).filter((m) => ['asset', 'project_sync'].includes(m.type));
  assert.deepEqual(restored.map((m) => m.data ?? m.type), [data, 'project_sync']);
  editor.send({ type: 'project_update', project: { name: 'Plan' } });

  for (const { ws } of [viewer, editor, late, afterRemoval]) {
    ws.close();
    await once(ws, 'close');
  }
  await api('PUT', '/files', owner, { project: withFile });
  assert.equal((await api('GET', '/files', owner)).body.project.snapshots[0].dataUrl, `asset:${id}`);
});
