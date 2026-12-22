import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApartmentProject, createStudioProject } from '../../core/schema/templates';
import { useFloorCraftStore } from '../../core/store/useFloorCraftStore';
import { collabManager } from './collabManager';

class FakeSocket {
  static OPEN = 1;
  static last: FakeSocket;
  readyState = 1;
  sent: Array<Record<string, unknown>> = [];
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: ((ev: { code: number }) => void) | null = null;
  constructor() {
    FakeSocket.last = this;
  }
  send(raw: string) {
    this.sent.push(JSON.parse(raw));
  }
  close() {}
  receive(msg: unknown) {
    this.onmessage?.({ data: JSON.stringify(msg) });
  }
}

const store = () => useFloorCraftStore.getState();
const mine = createStudioProject('space_mine');
const hosted = { ...createApartmentProject('space_host'), name: 'Host Plan' };

const join = async () => {
  await collabManager.connect('http://localhost:4175', hosted.id, 'Guest', '#2563eb', 'edit.token');
  return FakeSocket.last;
};
const welcome = (project: unknown, role = 'edit') => ({
  type: 'welcome',
  clientId: 'c1',
  role,
  peers: [],
  comments: [],
  project,
});

describe('live rooms', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('WebSocket', FakeSocket);
    const tokens = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => tokens.get(k) ?? null,
      setItem: (k: string, v: string) => tokens.set(k, v),
    });
    useFloorCraftStore.setState({
      projects: [mine],
      spaces: [{ id: 'space_mine', name: 'Mine', description: '', color: '#000', createdAt: '' }],
      activeProjectId: null,
      appScreen: 'dashboard',
    });
  });
  afterEach(() => {
    collabManager.disconnect();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('opens an invited plan as a separate project and keeps the guest project intact', async () => {
    (await join()).receive(welcome(hosted, 'view'));
    expect(store().projects.map((p) => p.name)).toEqual(['Host Plan', mine.name]);
    expect(store().projects[1]).toBe(mine);
    expect(store().activeProjectId).toBe(hosted.id);
    expect(store().getActiveProject()?.spaceId).toBe('space_mine');
  });

  describe('renders and other large files', () => {
    const render = `data:image/png;base64,${'A'.repeat(5000)}`;
    const snapshot = { id: 's1', name: 'Render', dataUrl: render } as (typeof hosted.snapshots)[number];
    const withRender = { ...hosted, snapshots: [snapshot] };
    const edit = () => {
      store().addCatalogItem('sofa-3seat', 0, 0);
      vi.advanceTimersByTime(500);
    };
    const types = (ws: FakeSocket) => ws.sent.map((m) => m.type).filter((t) => t !== 'join');

    it('sends each file once and then only refers to it', async () => {
      const ws = await join();
      ws.receive({ ...welcome(withRender), supportsAssets: true });
      edit();
      edit();
      expect(types(ws)).toEqual(['asset', 'project_update', 'project_update']);
      expect(JSON.stringify(ws.sent.slice(-2))).not.toContain('AAAA');
    });

    it('restores received files and does not send them back', async () => {
      const ws = await join();
      ws.receive({ type: 'asset', id: 'abc', data: render });
      const project = { ...withRender, snapshots: [{ ...snapshot, dataUrl: 'asset:abc' }] };
      ws.receive({ ...welcome(project), supportsAssets: true });
      expect(store().getActiveProject()?.snapshots[0].dataUrl).toBe(render);
      edit();
      expect(types(ws)).toEqual(['project_update']);
    });

    it('sends whole projects to a server without file support', async () => {
      const ws = await join();
      ws.receive(welcome(withRender));
      edit();
      expect(types(ws)).toEqual(['project_update']);
      expect(JSON.stringify(ws.sent)).toContain('AAAA');
    });
  });

  it('changes nothing when the shared plan does not exist', async () => {
    const ws = await join();
    ws.receive(welcome(null));
    expect(store().projects).toEqual([mine]);
    expect(ws.sent).toEqual([]);
    expect(store().collabStatus).toBe('disconnected');
    expect(store().toast?.tone).toBe('error');
  });

  it('syncs only the room project after the user switches to another one', async () => {
    const ws = await join();
    ws.receive(welcome(hosted));
    store().openProject(mine.id);

    ws.receive({ type: 'project_sync', project: { ...hosted, name: 'Renamed by host' } });
    expect(store().projects.map((p) => p.name)).toEqual(['Renamed by host', mine.name]);

    store().addCatalogItem('sofa-3seat', 0, 0);
    vi.advanceTimersByTime(500);
    expect(ws.sent).toEqual([]);

    store().openProject(hosted.id);
    store().addCatalogItem('sofa-3seat', 0, 0);
    vi.advanceTimersByTime(500);
    expect(ws.sent.map((m) => m.type)).toEqual(['project_update']);
  });

  it('lets viewers look around but not edit or comment', async () => {
    (await join()).receive(welcome(hosted, 'view'));
    const floor = store().getActiveFloor()!;
    expect(store().addCatalogItem('sofa-3seat', 0, 0)).toBeNull();
    store().moveNode(floor.nodes[0].id, 99, 99);
    expect(store().addCommentPin(floor.id, 0, 0, 'Hi')).toBeNull();
    store().stampRoom('rectangle', 0, 0);
    expect(store().toast?.message).toContain('not change it');
    expect(store().getActiveFloor()).toBe(floor);

    store().setSelection({ kind: 'item', ids: [floor.items[0].id] });
    store().deleteSelected();
    store().deleteWall(floor.walls[0].id);
    expect(store().deletedRecords).toEqual([]);

    store().updateEnvironment({ skyPreset: 'evening' });
    expect(store().getActiveProject()?.environment.skyPreset).toBe('evening');

    store().openProject(mine.id);
    expect(store().addCatalogItem('sofa-3seat', 0, 0)).not.toBeNull();
  });

  it('explains when an invite is rejected', async () => {
    const ws = await join();
    ws.onclose?.({ code: 4401 });
    expect(store().collabStatus).toBe('disconnected');
    expect(store().toast?.message).toContain('not valid');
    expect(store().projects).toEqual([mine]);
  });

  it('keeps working access when a later invite link is broken', async () => {
    (await join()).receive(welcome(hosted));
    await collabManager.connect('http://localhost:4175', hosted.id, 'Guest', '#2563eb', 'edit.broken');
    FakeSocket.last.onclose?.({ code: 4401 });

    await collabManager.connect('http://localhost:4175', hosted.id, 'Guest', '#2563eb');
    (FakeSocket.last as unknown as WebSocket).onopen?.(new Event('open'));
    expect(FakeSocket.last.sent[0]).toMatchObject({ type: 'join', token: 'edit.token' });
  });

  it('does not open a plan from a link without an invite', async () => {
    const before = FakeSocket.last;
    await collabManager.connect('http://localhost:4175', 'unknown-room', 'Guest', '#2563eb');
    expect(FakeSocket.last).toBe(before);
    expect(store().toast?.tone).toBe('error');
  });
});
