import {
  registerProjectBroadcastHook,
  useFloorCraftStore,
} from '../../core/store/useFloorCraftStore';
import type { CommentPin, Project, Vec2 } from '../../core/schema/types';
import { RoomAssets } from './roomAssets';
import { ensureRoomToken, getRoomToken, projectUrl, rememberRoomToken } from './roomAccess';

const INVALID_INVITE = 4401;
const UNREACHABLE = 'Could not reach the collaboration server. Check that it is running and the address is right.';

class CollabManager {
  private ws: WebSocket | null = null;
  private roomId: string | null = null;
  private lastCursorSent = 0;
  private pushTimer: ReturnType<typeof setTimeout> | null = null;
  private suppressBroadcast = false;
  private attempt = 0;
  private assets: RoomAssets | null = null;

  constructor() {
    registerProjectBroadcastHook((project) => {
      if (this.suppressBroadcast || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      if (project.id !== this.roomId) return;
      const state = useFloorCraftStore.getState();
      if (state.collabRole !== 'edit') return;
      if (this.pushTimer) clearTimeout(this.pushTimer);
      this.pushTimer = setTimeout(() => {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) this.sendProject(this.ws, project);
      }, 180);
    });
  }

  private sendProject(ws: WebSocket, project: Project) {
    if (!this.assets) {
      ws.send(JSON.stringify({ type: 'project_update', project }));
      return;
    }
    const { value, added } = this.assets.detach(project);
    for (const asset of added) ws.send(JSON.stringify({ type: 'asset', ...asset }));
    ws.send(JSON.stringify({ type: 'project_update', project: value }));
  }

  async connect(serverUrl: string, roomId: string, name: string, color: string, inviteToken?: string) {
    this.disconnect();
    const store = useFloorCraftStore.getState();
    store.setCollabState({
      collabStatus: 'connecting',
      collabServerUrl: serverUrl,
      collabUserName: name,
      collabUserColor: color,
    });

    const attempt = ++this.attempt;
    let token: string;
    try {
      const isLocal = store.projects.some((p) => p.id === roomId);
      const known = getRoomToken(serverUrl, roomId);
      if (!inviteToken && !known && !isLocal) throw new Error('This invite link is incomplete. Ask for a new one.');
      token = known?.startsWith('owner.') ? known : (inviteToken ?? known ?? (await ensureRoomToken(serverUrl, roomId)));
    } catch (err) {
      if (attempt !== this.attempt) return;
      this.disconnect();
      store.notify(err instanceof TypeError ? UNREACHABLE : (err as Error).message, 'error');
      return;
    }
    if (attempt !== this.attempt) return;

    const wsBase = serverUrl.replace(/^http/i, 'ws').replace(/\/$/, '');
    const ws = new WebSocket(`${wsBase}/ws`);
    this.ws = ws;
    this.roomId = roomId;
    const assets = new RoomAssets();

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'join', room: roomId, token, name, color }));
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.project) msg.project = assets.attach(msg.project);
        const st = useFloorCraftStore.getState();
        if (msg.type === 'asset') {
          assets.add(msg);
        } else if (msg.type === 'welcome') {
          // Older servers do not store files separately, so they still get whole projects.
          this.assets = msg.supportsAssets ? assets : null;
          try {
            rememberRoomToken(serverUrl, roomId, token);
          } catch {
            // Without storage a guest can still join, but needs the link again next time.
          }
          st.setCollabState({
            collabStatus: 'connected',
            collabRoomId: roomId,
            collabRole: msg.role,
            collabClientId: msg.clientId,
            collabPeers: msg.peers || [],
          });
          const local = st.projects.find((p) => p.id === roomId);
          if (msg.project) {
            this.suppressBroadcast = true;
            if (local) st.applyRemoteProject(roomId, msg.project);
            else st.openSharedProject(roomId, msg.project);
            this.suppressBroadcast = false;
          } else if (!local) {
            this.disconnect();
            st.notify('This shared plan is not available. Ask the owner to connect and resend the link.', 'error');
            return;
          } else if (msg.role === 'edit' && ws.readyState === WebSocket.OPEN) {
            // Seed server SQLite with the local project if the room is fresh & user can edit
            this.sendProject(ws, local);
          }
          st.notify(`Connected to live room (${msg.role} access)`, 'success');
          if (Array.isArray(msg.comments) && msg.comments.length > 0) {
            st.syncCommentsFromRemote(roomId, msg.comments);
          }
        } else if (msg.type === 'presence') {
          st.setCollabState({ collabPeers: msg.peers || [] });
        } else if (msg.type === 'cursor') {
          const nextPeers = st.collabPeers.map((p) =>
            p.clientId === msg.clientId
              ? { ...p, cursor: msg.cursor, viewMode: msg.viewMode || p.viewMode }
              : p
          );
          st.setCollabState({ collabPeers: nextPeers });
        } else if (msg.type === 'project_sync' && msg.project) {
          this.suppressBroadcast = true;
          st.applyRemoteProject(roomId, msg.project);
          this.suppressBroadcast = false;
        } else if (msg.type === 'comments_sync' && Array.isArray(msg.comments)) {
          st.syncCommentsFromRemote(roomId, msg.comments);
        }
      } catch {
        // ignore malformed packet
      }
    };

    ws.onerror = () => {
      if (this.ws === ws) useFloorCraftStore.getState().notify(UNREACHABLE, 'error');
    };

    ws.onclose = (ev) => {
      if (this.ws === ws) {
        if (ev.code === INVALID_INVITE) {
          useFloorCraftStore
            .getState()
            .notify('This invite link is not valid for the plan. Ask for a new one.', 'error');
        }
        this.ws = null;
        this.roomId = null;
        this.assets = null;
        useFloorCraftStore.getState().setCollabState({
          collabStatus: 'disconnected',
          collabRoomId: null,
          collabRole: 'edit',
          collabClientId: null,
          collabPeers: [],
        });
      }
    };
  }

  disconnect() {
    this.attempt++;
    if (this.pushTimer) clearTimeout(this.pushTimer);
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      this.roomId = null;
      this.assets = null;
      old.close();
    }
    useFloorCraftStore.getState().setCollabState({
      collabStatus: 'disconnected',
      collabRoomId: null,
      collabRole: 'edit',
      collabClientId: null,
      collabPeers: [],
    });
  }

  sendCursor(cursor: Vec2) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (now - this.lastCursorSent < 65) return;
    this.lastCursorSent = now;
    const viewMode = useFloorCraftStore.getState().viewMode;
    this.ws.send(JSON.stringify({ type: 'cursor', cursor, viewMode }));
  }

  broadcastCommentUpsert(comment: CommentPin) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'comment_upsert', comment }));
  }

  broadcastCommentDelete(commentId: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'comment_delete', commentId }));
  }

  async saveProjectToServer(serverUrl: string, project: Project): Promise<boolean> {
    try {
      const token = await ensureRoomToken(serverUrl, project.id);
      const res = await fetch(projectUrl(serverUrl, project.id), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ project }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async loadProjectFromServer(serverUrl: string, projectId: string): Promise<Project | null> {
    try {
      const token = getRoomToken(serverUrl, projectId);
      if (!token) return null;
      const res = await fetch(projectUrl(serverUrl, projectId), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data.project ?? null;
    } catch {
      return null;
    }
  }

  getActiveRoomId(): string | null {
    return this.roomId;
  }
}

export const collabManager = new CollabManager();
