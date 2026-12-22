import {
  registerProjectBroadcastHook,
  useFloorCraftStore,
} from '../../core/store/useFloorCraftStore';
import type { CollabRole, CommentPin, Project, Vec2 } from '../../core/schema/types';

class CollabManager {
  private ws: WebSocket | null = null;
  private roomId: string | null = null;
  private lastCursorSent = 0;
  private pushTimer: ReturnType<typeof setTimeout> | null = null;
  private suppressBroadcast = false;

  constructor() {
    registerProjectBroadcastHook((project) => {
      if (this.suppressBroadcast || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      if (project.id !== this.roomId) return;
      const state = useFloorCraftStore.getState();
      if (state.collabRole !== 'edit') return;
      if (this.pushTimer) clearTimeout(this.pushTimer);
      this.pushTimer = setTimeout(() => {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'project_update', project }));
        }
      }, 180);
    });
  }

  connect(serverUrl: string, roomId: string, name: string, role: CollabRole, color: string) {
    this.disconnect();
    const store = useFloorCraftStore.getState();
    store.setCollabState({
      collabStatus: 'connecting',
      collabServerUrl: serverUrl,
      collabUserName: name,
      collabRole: role,
      collabUserColor: color,
    });

    const wsBase = serverUrl.replace(/^http/i, 'ws').replace(/\/$/, '');
    const params = new URLSearchParams({ room: roomId, name, role, color });
    const ws = new WebSocket(`${wsBase}/ws?${params.toString()}`);
    this.ws = ws;
    this.roomId = roomId;

    ws.onopen = () => {
      useFloorCraftStore.getState().setCollabState({ collabStatus: 'connected' });
      useFloorCraftStore.getState().notify(`Connected to live room (${role} access)`, 'success');
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        const st = useFloorCraftStore.getState();
        if (msg.type === 'welcome') {
          st.setCollabState({
            collabClientId: msg.clientId,
            collabPeers: msg.peers || [],
          });
          const local = st.projects.find((p) => p.id === roomId);
          if (msg.project) {
            this.suppressBroadcast = true;
            if (local) {
              st.applyRemoteProject(roomId, msg.project);
              // Undo steps from before joining would overwrite the room's plan.
              if (st.activeProjectId === roomId) useFloorCraftStore.setState({ past: [], future: [] });
            } else st.openSharedProject(roomId, msg.project);
            this.suppressBroadcast = false;
          } else if (!local) {
            this.disconnect();
            st.notify('This shared plan is not available. Ask the owner to connect and resend the link.', 'error');
            return;
          } else if (role === 'edit' && ws.readyState === WebSocket.OPEN) {
            // Seed server SQLite with the local project if the room is fresh & user can edit
            ws.send(JSON.stringify({ type: 'project_update', project: local }));
          }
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
      useFloorCraftStore
        .getState()
        .notify(
          'Could not reach collaboration server. Start `npm start` inside `server/` first.',
          'error'
        );
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
        this.roomId = null;
        useFloorCraftStore.getState().setCollabState({
          collabStatus: 'disconnected',
          collabClientId: null,
          collabPeers: [],
        });
      }
    };
  }

  disconnect() {
    if (this.pushTimer) clearTimeout(this.pushTimer);
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      this.roomId = null;
      old.close();
    }
    useFloorCraftStore.getState().setCollabState({
      collabStatus: 'disconnected',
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
      const base = serverUrl.replace(/\/$/, '');
      const res = await fetch(`${base}/api/projects/${encodeURIComponent(project.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async loadProjectFromServer(serverUrl: string, projectId: string): Promise<Project | null> {
    try {
      const base = serverUrl.replace(/\/$/, '');
      const res = await fetch(`${base}/api/projects/${encodeURIComponent(projectId)}`);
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
