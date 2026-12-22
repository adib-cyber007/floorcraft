import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { WebSocketServer } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 4175);
const HOST = process.env.HOST || '127.0.0.1';
const DB_PATH = process.env.FLOORCRAFT_DB || path.join(__dirname, 'floorcraft.sqlite');

const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    floor_id TEXT NOT NULL,
    x REAL NOT NULL,
    y REAL NOT NULL,
    author TEXT NOT NULL,
    color TEXT NOT NULL,
    text TEXT NOT NULL,
    resolved INTEGER NOT NULL DEFAULT 0,
    replies TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS project_keys (
    project_id TEXT PRIMARY KEY,
    secret TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS assets (
    project_id TEXT NOT NULL,
    id TEXT NOT NULL,
    data TEXT NOT NULL,
    PRIMARY KEY (project_id, id)
  );
`);

const JOIN_TIMEOUT_MS = 10_000;
const ROLE_RANK = { view: 0, comment: 1, edit: 2, owner: 3 };

function signRole(secret, role) {
  return createHmac('sha256', secret).update(role).digest('base64url');
}

/** Registers a project once and returns the owner token, or null if it is already registered. */
function claimProject(projectId) {
  const secret = randomBytes(32).toString('hex');
  const result = db
    .prepare('INSERT OR IGNORE INTO project_keys (project_id, secret) VALUES (?, ?)')
    .run(projectId, secret);
  return result.changes === 1 ? `owner.${signRole(secret, 'owner')}` : null;
}

function createInvite(projectId, role) {
  const { secret } = db.prepare('SELECT secret FROM project_keys WHERE project_id = ?').get(projectId);
  return `${role}.${signRole(secret, role)}`;
}

/** Returns the role a token grants on a project, or null when the token is not valid for it. */
function verifyToken(projectId, token) {
  const [role, signature] = String(token ?? '').split('.');
  if (!Object.hasOwn(ROLE_RANK, role) || !signature) return null;
  const row = db.prepare('SELECT secret FROM project_keys WHERE project_id = ?').get(projectId);
  if (!row) return null;
  const expected = Buffer.from(signRole(row.secret, role));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual) ? role : null;
}

function can(role, needed) {
  return role !== null && ROLE_RANK[role] >= ROLE_RANK[needed];
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let bytes = 0;
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > 15 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(JSON.stringify(data));
}

function listComments(projectId) {
  const rows = db
    .prepare('SELECT * FROM comments WHERE project_id = ? ORDER BY created_at ASC')
    .all(projectId);
  return rows.map((r) => ({
    id: r.id,
    floorId: r.floor_id,
    x: r.x,
    y: r.y,
    author: r.author,
    color: r.color,
    text: r.text,
    resolved: Boolean(r.resolved),
    replies: JSON.parse(r.replies || '[]'),
    createdAt: r.created_at,
  }));
}

function saveComment(projectId, c, defaults) {
  db.prepare(
    `INSERT INTO comments (id, project_id, floor_id, x, y, author, color, text, resolved, replies, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET text = excluded.text, resolved = excluded.resolved, replies = excluded.replies
     WHERE comments.project_id = excluded.project_id`
  ).run(
    String(c.id),
    projectId,
    String(c.floorId || ''),
    Number(c.x || 0),
    Number(c.y || 0),
    String(c.author || defaults.author),
    String(c.color || defaults.color),
    String(c.text || ''),
    c.resolved ? 1 : 0,
    JSON.stringify(c.replies || []),
    String(c.createdAt || new Date().toISOString())
  );
}

function saveProject(id, project) {
  const now = new Date().toISOString();
  const name = String(project?.name || 'Untitled Project');
  const payload = JSON.stringify({ ...project, id, updatedAt: now });
  db.prepare(
    `INSERT INTO projects (id, name, payload, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, payload = excluded.payload, updated_at = excluded.updated_at`
  ).run(id, name, payload, now);
  return now;
}

const ASSET_REF = /"asset:([0-9a-f]{32})"/g;

/** Large files are stored once per project and never change. Its payload refers to them as "asset:<id>". */
function saveAsset(projectId, id, data) {
  if (!/^[0-9a-f]{32}$/.test(id) || typeof data !== 'string' || !data.startsWith('data:')) return;
  db.prepare('INSERT OR IGNORE INTO assets (project_id, id, data) VALUES (?, ?, ?)').run(projectId, id, data);
}

function assetIds(payload) {
  return new Set([...payload.matchAll(ASSET_REF)].map((m) => m[1]));
}

function referencedAssets(projectId, payload, previousPayload = '') {
  const find = db.prepare('SELECT id, data FROM assets WHERE project_id = ? AND id = ?');
  const previous = assetIds(previousPayload);
  const added = [...assetIds(payload)].filter((id) => !previous.has(id));
  return added.map((id) => find.get(projectId, id)).filter(Boolean);
}

function embedAssets(projectId, payload) {
  const dataById = new Map(referencedAssets(projectId, payload).map((a) => [a.id, a.data]));
  return payload.replace(ASSET_REF, (ref, id) => (dataById.has(id) ? JSON.stringify(dataById.get(id)) : ref));
}

/** Runs once a room is empty, because an open editor can still undo back to a removed file. */
function deleteUnusedAssets(projectId) {
  const row = db.prepare('SELECT payload FROM projects WHERE id = ?').get(projectId);
  const used = assetIds(row?.payload ?? '');
  for (const { id } of db.prepare('SELECT id FROM assets WHERE project_id = ?').all(projectId)) {
    if (!used.has(id)) db.prepare('DELETE FROM assets WHERE project_id = ? AND id = ?').run(projectId, id);
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
  const parts = url.pathname.split('/').filter(Boolean);

  try {
    if (req.method === 'GET' && url.pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, service: 'floorcraft-collab', rooms: rooms.size });
    }

    if (parts[0] === 'api' && parts[1] === 'projects') {
      const projectId = parts[2];
      if (!projectId) return sendJson(res, 400, { error: 'Missing project id' });

      // POST /api/projects/:id/claim
      if (req.method === 'POST' && parts[3] === 'claim') {
        const token = claimProject(projectId);
        if (!token) return sendJson(res, 403, { error: 'Project already has an owner' });
        return sendJson(res, 201, { token });
      }

      const role = verifyToken(projectId, (req.headers.authorization ?? '').replace(/^Bearer /, ''));
      if (!role) return sendJson(res, 401, { error: 'Invalid or missing project token' });
      const forbidden = () => sendJson(res, 403, { error: `Not allowed with ${role} access` });

      // POST /api/projects/:id/invites
      if (req.method === 'POST' && parts[3] === 'invites') {
        const { role: invited } = await readJsonBody(req);
        if (!['view', 'comment', 'edit'].includes(invited)) return sendJson(res, 400, { error: 'Unknown role' });
        if (!can(role, 'edit')) return forbidden();
        return sendJson(res, 201, { token: createInvite(projectId, invited) });
      }

      // GET /api/projects/:id
      if (req.method === 'GET' && parts.length === 3) {
        const row = db.prepare('SELECT payload FROM projects WHERE id = ?').get(projectId);
        if (!row) return sendJson(res, 404, { error: 'Project not found' });
        return sendJson(res, 200, { project: JSON.parse(embedAssets(projectId, row.payload)), comments: listComments(projectId) });
      }

      // PUT /api/projects/:id
      if (req.method === 'PUT' && parts.length === 3) {
        if (!can(role, 'edit')) return forbidden();
        const body = await readJsonBody(req);
        const updatedAt = saveProject(projectId, body.project || body);
        return sendJson(res, 200, { ok: true, id: projectId, updatedAt });
      }

      // DELETE /api/projects/:id
      if (req.method === 'DELETE' && parts.length === 3) {
        if (!can(role, 'owner')) return forbidden();
        db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
        db.prepare('DELETE FROM comments WHERE project_id = ?').run(projectId);
        db.prepare('DELETE FROM assets WHERE project_id = ?').run(projectId);
        return sendJson(res, 200, { ok: true });
      }

      // GET /api/projects/:id/comments
      if (req.method === 'GET' && parts[3] === 'comments') {
        return sendJson(res, 200, { comments: listComments(projectId) });
      }

      // POST /api/projects/:id/comments
      if (req.method === 'POST' && parts[3] === 'comments') {
        if (!can(role, 'comment')) return forbidden();
        const body = await readJsonBody(req);
        const id = body.id || `cmt_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        saveComment(projectId, { ...body, id }, { author: 'Designer', color: '#20bd57' });
        broadcast(projectId, null, { type: 'comments_sync', comments: listComments(projectId) });
        return sendJson(res, 201, { ok: true, id });
      }
    }

    return sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    return sendJson(res, 500, { error: err instanceof Error ? err.message : 'Server error' });
  }
});

// Real-time WebSocket Rooms
const wss = new WebSocketServer({ server, path: '/ws' });
/** @type {Map<string, Map<string, { ws: import('ws').WebSocket, meta: any }>>} */
const rooms = new Map();

function getRoom(roomId) {
  if (!rooms.has(roomId)) rooms.set(roomId, new Map());
  return rooms.get(roomId);
}

function presenceList(roomId) {
  const room = rooms.get(roomId);
  if (!room) return [];
  return [...room.values()].map((c) => c.meta);
}

function broadcast(roomId, excludeClientId, payload) {
  const room = rooms.get(roomId);
  if (!room) return;
  const msg = JSON.stringify(payload);
  for (const [cid, peer] of room.entries()) {
    if (cid === excludeClientId) continue;
    if (peer.ws.readyState === 1) {
      peer.ws.send(msg);
    }
  }
}

wss.on('connection', (ws) => {
  const joinTimer = setTimeout(() => ws.close(4408, 'Join timed out'), JOIN_TIMEOUT_MS);
  ws.on('close', () => clearTimeout(joinTimer));
  ws.on('error', () => ws.terminate());

  // The token travels in the first frame so it never appears in a URL or access log.
  ws.once('message', (raw) => {
    clearTimeout(joinTimer);
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      msg = null;
    }
    const isJoin = msg?.type === 'join' && typeof msg.room === 'string' && typeof msg.token === 'string';
    const role = isJoin ? verifyToken(msg.room, msg.token) : null;
    if (!role) {
      ws.close(4401, 'Invalid invite');
      return;
    }
    joinRoom(ws, msg.room, role, {
      name: typeof msg.name === 'string' && msg.name ? msg.name.slice(0, 40) : 'Collaborator',
      color: typeof msg.color === 'string' && msg.color ? msg.color : '#20bd57',
    });
  });
});

function joinRoom(ws, roomId, grantedRole, { name, color }) {
  const role = grantedRole === 'owner' ? 'edit' : grantedRole;
  const clientId = `peer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const room = getRoom(roomId);
  const meta = { clientId, name, color, role, viewMode: '2d', cursor: undefined };
  room.set(clientId, { ws, meta });

  // Send initial room state (persisted project if present + peers + comments)
  const existingRow = db.prepare('SELECT payload FROM projects WHERE id = ?').get(roomId);
  for (const asset of referencedAssets(roomId, existingRow?.payload ?? '')) {
    ws.send(JSON.stringify({ type: 'asset', ...asset }));
  }
  ws.send(
    JSON.stringify({
      type: 'welcome',
      supportsAssets: true,
      clientId,
      role,
      roomId,
      peers: presenceList(roomId),
      comments: listComments(roomId),
      project: existingRow ? JSON.parse(existingRow.payload) : null,
    })
  );

  broadcast(roomId, clientId, { type: 'presence', peers: presenceList(roomId) });

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(String(raw));
      if (msg.type === 'cursor') {
        meta.cursor = msg.cursor;
        if (msg.viewMode) meta.viewMode = msg.viewMode;
        broadcast(roomId, clientId, {
          type: 'cursor',
          clientId,
          cursor: msg.cursor,
          viewMode: meta.viewMode,
        });
      } else if (msg.type === 'asset') {
        if (!can(role, 'edit')) return;
        saveAsset(roomId, msg.id, msg.data);
      } else if (msg.type === 'project_update') {
        if (!can(role, 'edit')) return;
        if (msg.project) {
          const before = db.prepare('SELECT payload FROM projects WHERE id = ?').get(roomId)?.payload ?? '';
          saveProject(roomId, msg.project);
          // Sent when the plan starts using a file, so an undo also reaches people who joined after its removal.
          for (const asset of referencedAssets(roomId, JSON.stringify(msg.project), before)) {
            broadcast(roomId, clientId, { type: 'asset', ...asset });
          }
          broadcast(roomId, clientId, {
            type: 'project_sync',
            senderId: clientId,
            senderName: name,
            project: msg.project,
          });
        }
      } else if (msg.type === 'comment_upsert') {
        if (!can(role, 'comment')) return;
        const c = msg.comment;
        if (!c || !c.id) return;
        saveComment(roomId, c, { author: name, color });
        broadcast(roomId, null, { type: 'comments_sync', comments: listComments(roomId) });
      } else if (msg.type === 'comment_delete') {
        if (!can(role, 'comment')) return;
        db.prepare('DELETE FROM comments WHERE id = ? AND project_id = ?').run(msg.commentId, roomId);
        broadcast(roomId, null, { type: 'comments_sync', comments: listComments(roomId) });
      }
    } catch {
      // Ignore malformed frame
    }
  });

  ws.on('close', () => {
    room.delete(clientId);
    if (room.size === 0) {
      rooms.delete(roomId);
      deleteUnusedAssets(roomId);
    } else {
      broadcast(roomId, null, { type: 'presence', peers: presenceList(roomId) });
    }
  });
}

server.listen(PORT, HOST, () => {
  console.log(`FloorCraft Collaboration Server listening on http://${HOST}:${server.address().port} (SQLite: ${DB_PATH})`);
});
