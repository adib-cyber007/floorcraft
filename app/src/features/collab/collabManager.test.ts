import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApartmentProject, createStudioProject } from '../../core/schema/templates';
import { useFloorCraftStore } from '../../core/store/useFloorCraftStore';
import * as persistence from '../../core/store/persistence';
import { collabManager } from './collabManager';

class FakeSocket {
  static OPEN = 1;
  static last: FakeSocket;
  readyState = 1;
  sent: Array<Record<string, unknown>> = [];
  onmessage: ((ev: { data: string }) => void) | null = null;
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

const join = (role: 'edit' | 'view' = 'edit', room = hosted.id) => {
  collabManager.connect('http://localhost:4175', room, 'Guest', role, '#2563eb');
  return FakeSocket.last;
};
const welcome = (project: unknown) => ({ type: 'welcome', clientId: 'c1', peers: [], comments: [], project });

describe('live rooms', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('WebSocket', FakeSocket);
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

  it('opens an invited plan as a separate project and keeps the guest project intact', () => {
    join('view').receive(welcome(hosted));
    expect(store().projects.map((p) => p.name)).toEqual(['Host Plan', mine.name]);
    expect(store().projects[1]).toBe(mine);
    expect(store().activeProjectId).toBe(hosted.id);
    expect(store().getActiveProject()?.spaceId).toBe('space_mine');
  });

  it('drops undo steps from before joining, so undo cannot overwrite the room', () => {
    useFloorCraftStore.setState({ projects: [hosted, mine] });
    store().openProject(hosted.id);
    store().addCatalogItem('sofa-3seat', 0, 0);
    expect(store().past).toHaveLength(1);
    join().receive(welcome({ ...hosted, name: 'Live version' }));
    store().undo();
    expect(store().getActiveProject()?.name).toBe('Live version');
  });

  it('changes nothing when the shared plan does not exist', () => {
    const ws = join();
    ws.receive(welcome(null));
    expect(store().projects).toEqual([mine]);
    expect(ws.sent).toEqual([]);
    expect(store().collabStatus).toBe('disconnected');
    expect(store().toast?.tone).toBe('error');
  });

  it('saves comments that arrive while the shared plan is closed', () => {
    const save = vi.spyOn(persistence, 'saveProjectToDb').mockResolvedValue(undefined as never);
    const ws = join();
    ws.receive(welcome(hosted));
    store().openProject(mine.id);
    save.mockClear();

    const comments = [{ id: 'cmt_1', text: 'Move the sofa' }];
    ws.receive({ type: 'comments_sync', comments });
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ id: hosted.id, comments }));
    save.mockRestore();
  });

  it('syncs only the room project after the user switches to another one', () => {
    const ws = join();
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
});
