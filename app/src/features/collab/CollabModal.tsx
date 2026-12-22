import React, { useState } from 'react';
import {
  ChatCircleDots,
  CheckCircle,
  CloudArrowDown,
  CloudArrowUp,
  Copy,
  MapPin,
  PaperPlaneRight,
  PlugsConnected,
  Trash,
  UsersThree,
  X,
} from '@phosphor-icons/react';
import { useFloorCraftStore } from '../../core/store/useFloorCraftStore';
import type { CollabRole } from '../../core/schema/types';
import { collabManager } from './collabManager';
import { createInviteLink } from './roomAccess';

const PEER_COLORS = ['#20bd57', '#2563eb', '#9333ea', '#ea580c', '#e11d48', '#0891b2'];

export const CollabModal: React.FC = () => {
  const open = useFloorCraftStore((s) => s.showCollabModal);
  const project = useFloorCraftStore((s) => s.getActiveProject());
  const floor = useFloorCraftStore((s) => s.getActiveFloor());
  const collabStatus = useFloorCraftStore((s) => s.collabStatus);
  const collabServerUrl = useFloorCraftStore((s) => s.collabServerUrl);
  const collabUserName = useFloorCraftStore((s) => s.collabUserName);
  const collabUserColor = useFloorCraftStore((s) => s.collabUserColor);
  const collabPeers = useFloorCraftStore((s) => s.collabPeers);

  const {
    setModal,
    setCollabState,
    setActiveTool,
    setViewMode,
    addCommentPin,
    replyCommentPin,
    toggleResolveComment,
    deleteCommentPin,
    applyRemoteProject,
    notify,
  } = useFloorCraftStore();

  const [serverInput, setServerInput] = useState(collabServerUrl);
  const [nameInput, setNameInput] = useState(collabUserName);
  const [inviteRole, setInviteRole] = useState<CollabRole>('view');
  const [inviteLink, setInviteLink] = useState('');
  const [colorInput, setColorInput] = useState(collabUserColor);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [quickComment, setQuickComment] = useState('');

  if (!open || !project || !floor) return null;

  const comments = project.comments ?? [];
  const handleConnectToggle = () => {
    if (collabStatus === 'connected' || collabStatus === 'connecting') {
      collabManager.disconnect();
      notify('Disconnected from collaboration room', 'info');
    } else {
      void collabManager.connect(serverInput, project.id, nameInput || 'Designer', colorInput);
    }
  };

  const handleCopyShare = async () => {
    let link: string;
    try {
      link = await createInviteLink(serverInput, project.id, inviteRole);
    } catch (err) {
      notify(
        err instanceof TypeError ? `Could not reach the collaboration server at ${serverInput}.` : (err as Error).message,
        'error'
      );
      return;
    }
    setInviteLink(link);
    try {
      await navigator.clipboard.writeText(link);
      notify('Copied invite link to clipboard', 'success');
    } catch {
      notify('Your invite link is ready. Select it and copy it manually.', 'info');
    }
  };

  const handleCloudSave = async () => {
    const ok = await collabManager.saveProjectToServer(serverInput, project);
    if (ok) notify('Saved project snapshot to SQLite server', 'success');
    else notify('Cloud save failed. Ensure `server/` is running on ' + serverInput, 'error');
  };

  const handleCloudPull = async () => {
    const remote = await collabManager.loadProjectFromServer(serverInput, project.id);
    if (remote) {
      applyRemoteProject(project.id, remote);
      notify('Loaded latest version from SQLite server', 'success');
    } else {
      notify('No saved version found on server for this project ID.', 'info');
    }
  };

  const handleQuickAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickComment.trim()) return;
    setCollabState({ collabUserName: nameInput, collabUserColor: colorInput });
    const pin = addCommentPin(floor.id, 0, 0, quickComment);
    if (pin) {
      collabManager.broadcastCommentUpsert(pin);
      setQuickComment('');
      notify('Added comment pin at floor center', 'success');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#e2e5e9] bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#eceff2] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111315] text-[#25e459]">
              <UsersThree size={20} weight="bold" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#111315]">
                Live Collaboration & Spatial Comments
              </h2>
              <p className="text-xs text-[#5f6670]">
                Sync layouts in real time over WebSockets, persist to SQLite, and discuss pinned feedback
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModal('collab', false)}
            className="rounded-lg p-1.5 text-[#5f6670] hover:bg-[#f1f3f5]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-2">
          {/* LEFT: Connection, Roles, Presence & SQLite Cloud Sync */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#e2e5e9] bg-[#f8f9fb] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#5f6670]">
                  Multiplayer Room
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    collabStatus === 'connected'
                      ? 'bg-[#e9f9ef] text-[#116431]'
                      : collabStatus === 'connecting'
                        ? 'bg-[#fef3c7] text-[#92400e]'
                        : 'bg-[#eceff2] text-[#5f6670]'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      collabStatus === 'connected'
                        ? 'bg-[#20bd57]'
                        : collabStatus === 'connecting'
                          ? 'bg-[#f59e0b]'
                          : 'bg-[#9ca3af]'
                    }`}
                  />
                  {collabStatus}
                </span>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#4b5563]">Collaboration server URL</span>
                <input
                  type="text"
                  value={serverInput}
                  onChange={(e) => setServerInput(e.target.value)}
                  className="fc-mono w-full rounded-lg border border-[#d5dae0] bg-white px-2.5 py-1.5 text-xs"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#4b5563]">Your name</span>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full rounded-lg border border-[#d5dae0] bg-white px-2.5 py-1.5 text-xs"
                />
              </label>

              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#4b5563]">Cursor badge color</span>
                <div className="flex items-center gap-1.5">
                  {PEER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColorInput(c)}
                      style={{ backgroundColor: c }}
                      className={`h-5 w-5 rounded-full ${
                        colorInput === c ? 'ring-2 ring-[#111315] ring-offset-1' : ''
                      }`}
                      aria-label={`Select color ${c}`}
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleConnectToggle}
                className={`fc-transition flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold text-white ${
                  collabStatus === 'connected'
                    ? 'bg-[#dc2626] hover:bg-[#b91c1c]'
                    : 'bg-[#20bd57] hover:bg-[#199f47]'
                }`}
              >
                <PlugsConnected size={15} weight="bold" />
                {collabStatus === 'connected' ? 'Disconnect session' : 'Connect to live room'}
              </button>
            </div>

            {/* Invite Link & Cloud SQLite Persistence */}
            <div className="rounded-2xl border border-[#e2e5e9] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#111315]">Share Invite Link</span>
                <label className="flex items-center gap-1.5 text-xs text-[#4b5563]">
                  People with the link
                  <select
                    value={inviteRole}
                    onChange={(e) => {
                      setInviteRole(e.target.value as CollabRole);
                      setInviteLink('');
                    }}
                    className="rounded-lg border border-[#d5dae0] bg-white px-2 py-1 text-xs"
                  >
                    <option value="view">can view</option>
                    <option value="comment">can comment</option>
                    <option value="edit">can edit</option>
                  </select>
                </label>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={inviteLink}
                  placeholder="Copy to create a link"
                  aria-label="Invite link"
                  onFocus={(e) => e.target.select()}
                  className="fc-mono flex-1 rounded-lg border border-[#e2e5e9] bg-[#f8f9fb] px-2.5 py-1.5 text-[11px] text-[#4b5563]"
                />
                <button
                  type="button"
                  onClick={() => void handleCopyShare()}
                  className="flex items-center gap-1 rounded-lg bg-[#111315] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Copy size={13} /> Copy
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCloudSave()}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#d5dae0] py-2 text-xs font-semibold text-[#111315] hover:border-[#20bd57]"
                >
                  <CloudArrowUp size={15} className="text-[#20bd57]" />
                  Save to SQLite
                </button>
                <button
                  type="button"
                  onClick={() => void handleCloudPull()}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#d5dae0] py-2 text-xs font-semibold text-[#111315] hover:border-[#20bd57]"
                >
                  <CloudArrowDown size={15} className="text-[#2563eb]" />
                  Pull from SQLite
                </button>
              </div>
            </div>

            {/* Active Teammates */}
            <div className="rounded-2xl border border-[#e2e5e9] bg-white p-4 space-y-2">
              <div className="text-xs font-bold text-[#111315]">
                Active Collaborators ({collabPeers.length})
              </div>
              {collabPeers.length === 0 ? (
                <p className="text-xs text-[#6b7280]">
                  Run <code className="fc-mono rounded bg-[#f1f3f5] px-1">npm start</code> inside{' '}
                  <code className="fc-mono rounded bg-[#f1f3f5] px-1">server/</code> and connect from two browser tabs to see live cursors and instant sync.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {collabPeers.map((p) => (
                    <div
                      key={p.clientId}
                      className="flex items-center justify-between rounded-lg bg-[#f8f9fb] px-2.5 py-1.5 text-xs"
                    >
                      <span className="flex items-center gap-2 font-semibold text-[#111315]">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: p.color }}
                        />
                        {p.name}
                      </span>
                      <span className="fc-mono text-[11px] uppercase text-[#5f6670]">
                        {p.role} · {p.viewMode}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Spatial Floor-Plan Comments */}
          <div className="flex flex-col rounded-2xl border border-[#e2e5e9] bg-[#f8f9fb] p-4">
            <div className="flex items-center justify-between gap-2 pb-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#111315]">
                <ChatCircleDots size={16} className="text-[#20bd57]" />
                Pinned Floor Comments ({comments.length})
              </div>
              <button
                type="button"
                onClick={() => {
                  setViewMode('2d');
                  setActiveTool('comment');
                  setModal('collab', false);
                  notify('Click anywhere on the 2D floor plan to drop a comment pin', 'info');
                }}
                className="flex items-center gap-1 rounded-full bg-[#111315] px-3 py-1 text-[11px] font-semibold text-white"
              >
                <MapPin size={12} /> Drop pin on 2D plan
              </button>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
              {comments.length === 0 ? (
                <div className="rounded-xl border border-[#e2e5e9] bg-white p-6 text-center text-xs text-[#5f6670]">
                  No pinned comments yet. Drop a pin directly on the 2D floor plan or post a note below.
                </div>
              ) : (
                comments.map((c, idx) => (
                  <div
                    key={c.id}
                    className={`rounded-xl border bg-white p-3 space-y-2 ${
                      c.resolved ? 'border-[#e2e5e9] opacity-65' : 'border-[#d5dae0]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="fc-mono flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                          style={{ backgroundColor: c.color }}
                        >
                          {idx + 1}
                        </span>
                        <span className="text-xs font-bold text-[#111315]">{c.author}</span>
                        <span className="fc-mono text-[10px] text-[#6b7280]">
                          ({c.x.toFixed(1)}, {c.y.toFixed(1)})
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const upd = toggleResolveComment(c.id);
                            if (upd) collabManager.broadcastCommentUpsert(upd);
                          }}
                          className={`rounded p-1 ${
                            c.resolved ? 'text-[#20bd57]' : 'text-[#9ca3af] hover:text-[#20bd57]'
                          }`}
                          title={c.resolved ? 'Reopen thread' : 'Mark resolved'}
                        >
                          <CheckCircle size={15} weight={c.resolved ? 'fill' : 'regular'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            deleteCommentPin(c.id);
                            collabManager.broadcastCommentDelete(c.id);
                          }}
                          className="rounded p-1 text-[#9ca3af] hover:text-[#dc2626]"
                          title="Delete comment"
                        >
                          <Trash size={14} />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-[#374151]">{c.text}</p>

                    {c.replies.length > 0 && (
                      <div className="space-y-1 border-l-2 border-[#e2e5e9] pl-2.5">
                        {c.replies.map((r) => (
                          <div key={r.id} className="text-[11px]">
                            <span className="font-semibold text-[#111315]">{r.author}: </span>
                            <span className="text-[#4b5563]">{r.text}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const text = replyDrafts[c.id];
                        if (!text?.trim()) return;
                        const upd = replyCommentPin(c.id, text);
                        if (!upd) return;
                        collabManager.broadcastCommentUpsert(upd);
                        setReplyDrafts((d) => ({ ...d, [c.id]: '' }));
                      }}
                      className="flex gap-1.5 pt-1"
                    >
                      <input
                        type="text"
                        value={replyDrafts[c.id] || ''}
                        onChange={(e) => setReplyDrafts((d) => ({ ...d, [c.id]: e.target.value }))}
                        placeholder="Reply..."
                        className="flex-1 rounded-lg border border-[#e2e5e9] bg-[#f8f9fb] px-2 py-1 text-[11px] focus:border-[#20bd57] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-[#f1f3f5] px-2 py-1 text-[11px] font-semibold text-[#111315] hover:bg-[#e5e7eb]"
                      >
                        Send
                      </button>
                    </form>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleQuickAddComment} className="mt-3 flex gap-1.5 border-t border-[#e2e5e9] pt-3">
              <input
                type="text"
                value={quickComment}
                onChange={(e) => setQuickComment(e.target.value)}
                placeholder="Post a project note..."
                className="flex-1 rounded-full border border-[#d5dae0] bg-white px-3.5 py-1.5 text-xs focus:border-[#20bd57] focus:outline-none"
              />
              <button
                type="submit"
                className="flex items-center gap-1 rounded-full bg-[#20bd57] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#199f47]"
              >
                <PaperPlaneRight size={13} weight="bold" /> Post
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
