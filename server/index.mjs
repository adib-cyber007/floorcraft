import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { WebSocketServer } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4175);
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
`);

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
    'Access-Control-Allow-Headers': 'Content-Type',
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

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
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
      // GET /api/projects
      if (req.method === 'GET' && parts.length === 2) {
        const rows = db.prepare('SELECT id, name, updated_at FROM projects ORDER BY updated_at DESC').all();
        return sendJson(res, 200, { projects: rows });
      }

      const projectId = parts[2];
      if (!projectId) return sendJson(res, 400, { error: 'Missing project id' });

      // GET /api/projects/:id
      if (req.method === 'GET' && parts.length === 3) {
        const row = db.prepare('SELECT payload FROM projects WHERE id = ?').get(projectId);
        if (!row) return sendJson(res, 404, { error: 'Project not found' });
        return sendJson(res, 200, { project: JSON.parse(row.payload), comments: listComments(projectId) });
      }

      // PUT /api/projects/:id
      if (req.method === 'PUT' && parts.length === 3) {
        const body = await readJsonBody(req);
        const updatedAt = saveProject(projectId, body.project || body);
        return sendJson(res, 200, { ok: true, id: projectId, updatedAt });
      }

      // DELETE /api/projects/:id
      if (req.method === 'DELETE' && parts.length === 3) {
        db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
        db.prepare('DELETE FROM comments WHERE project_id = ?').run(projectId);
        return sendJson(res, 200, { ok: true });
      }

      // GET /api/projects/:id/comments
      if (req.method === 'GET' && parts[3] === 'comments') {
        return sendJson(res, 200, { comments: listComments(projectId) });
      }

      // POST /api/projects/:id/comments
      if (req.method === 'POST' && parts[3] === 'comments') {
        const body = await readJsonBody(req);
        const id = body.id || `cmt_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        const createdAt = body.createdAt || new Date().toISOString();
        db.prepare(
          `INSERT OR REPLACE INTO comments (id, project_id, floor_id, x, y, author, color, text, resolved, replies, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          id,
          projectId,
          String(body.floorId || ''),
          Number(body.x || 0),
          Number(body.y || 0),
          String(body.author || 'Designer'),
          String(body.color || '#20bd57'),
          String(body.text || ''),
          body.resolved ? 1 : 0,
          JSON.stringify(body.replies || []),
          createdAt
        );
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

wss.on('connection', (ws, req) => {
  const url = new URL(req.url || '/ws', `http://${req.headers.host || '127.0.0.1'}`);
  const roomId = url.searchParams.get('room') || 'default';
  const name = (url.searchParams.get('name') || 'Collaborator').slice(0, 40);
  const roleParam = url.searchParams.get('role');
  const role = roleParam === 'view' || roleParam === 'comment' ? roleParam : 'edit';
  const color = url.searchParams.get('color') || '#20bd57';
  const clientId = `peer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const room = getRoom(roomId);
  const meta = { clientId, name, color, role, viewMode: '2d', cursor: undefined };
  room.set(clientId, { ws, meta });

  // Send initial room state (persisted project if present + peers + comments)
  const existingRow = db.prepare('SELECT payload FROM projects WHERE id = ?').get(roomId);
  ws.send(
    JSON.stringify({
      type: 'welcome',
      clientId,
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
      } else if (msg.type === 'project_update') {
        if (role !== 'edit') return;
        if (msg.project) {
          saveProject(roomId, msg.project);
          broadcast(roomId, clientId, {
            type: 'project_sync',
            senderId: clientId,
            senderName: name,
            project: msg.project,
          });
        }
      } else if (msg.type === 'comment_upsert') {
        if (role === 'view') return;
        const c = msg.comment;
        if (!c || !c.id) return;
        db.prepare(
          `INSERT INTO comments (id, project_id, floor_id, x, y, author, color, text, resolved, replies, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET text = excluded.text, resolved = excluded.resolved, replies = excluded.replies`
        ).run(
          c.id,
          roomId,
          String(c.floorId || ''),
          Number(c.x || 0),
          Number(c.y || 0),
          String(c.author || name),
          String(c.color || color),
          String(c.text || ''),
          c.resolved ? 1 : 0,
          JSON.stringify(c.replies || []),
          c.createdAt || new Date().toISOString()
        );
        broadcast(roomId, null, { type: 'comments_sync', comments: listComments(roomId) });
      } else if (msg.type === 'comment_delete') {
        if (role === 'view') return;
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
    } else {
      broadcast(roomId, null, { type: 'presence', peers: presenceList(roomId) });
    }
  });
});

server.listen(PORT, HOST, () => {
  console.log(`FloorCraft Collaboration Server listening on http://${HOST}:${PORT} (SQLite: ${DB_PATH})`);
});
