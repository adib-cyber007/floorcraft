import type { CollabRole } from '../../core/schema/types';

const STORAGE_KEY = 'floorcraft_room_tokens_v1';

const normalize = (serverUrl: string) => serverUrl.replace(/\/$/, '');
const keyFor = (serverUrl: string, projectId: string) => `${normalize(serverUrl)}|${projectId}`;

function readTokens(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
  } catch {
    return {};
  }
}

export function projectUrl(serverUrl: string, projectId: string): string {
  return `${normalize(serverUrl)}/api/projects/${encodeURIComponent(projectId)}`;
}

export function getRoomToken(serverUrl: string, projectId: string): string | null {
  return readTokens()[keyFor(serverUrl, projectId)] ?? null;
}

export function rememberRoomToken(serverUrl: string, projectId: string, token: string) {
  const key = keyFor(serverUrl, projectId);
  const tokens = readTokens();
  // Opening your own invite link must not downgrade your access.
  if (tokens[key]?.startsWith('owner.')) return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...tokens, [key]: token }));
}

// The server issues the owner token only once, so it must not be requested unless it can be kept.
function assertTokenCanBeSaved() {
  const probe = `${STORAGE_KEY}_probe`;
  try {
    localStorage.setItem(probe, 'x'.repeat(500));
    localStorage.removeItem(probe);
  } catch {
    throw new Error('This browser cannot store access to the plan. Free up or allow site storage, then try again.');
  }
}

/** Returns this browser's token for a project, registering the project on first use. */
export async function ensureRoomToken(serverUrl: string, projectId: string): Promise<string> {
  const known = getRoomToken(serverUrl, projectId);
  if (known) return known;
  assertTokenCanBeSaved();
  const res = await fetch(`${projectUrl(serverUrl, projectId)}/claim`, { method: 'POST' });
  if (res.status === 403) throw new Error('This plan belongs to someone else. Ask them for an invite link.');
  if (!res.ok) throw new Error('The collaboration server could not register this plan.');
  const { token } = await res.json();
  rememberRoomToken(serverUrl, projectId, token);
  return token;
}

export async function createInviteLink(serverUrl: string, projectId: string, role: CollabRole): Promise<string> {
  const token = await ensureRoomToken(serverUrl, projectId);
  const res = await fetch(`${projectUrl(serverUrl, projectId)}/invites`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ role }),
  });
  if (res.status === 403) throw new Error('Only people who can edit this plan can invite others.');
  if (!res.ok) throw new Error('The collaboration server could not create an invite link.');
  const invite = await res.json();
  const query = new URLSearchParams({ room: projectId, server: normalize(serverUrl) });
  // The token sits in the hash because browsers never send that part to a web server.
  return `${window.location.origin}${window.location.pathname}?${query}#invite=${invite.token}`;
}
