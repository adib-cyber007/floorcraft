import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStudioProject } from '../schema/templates';
import { loadWorkspace, retryFailedSaves } from './persistence';
import { flushPendingSave, useFloorCraftStore } from './useFloorCraftStore';

const store = () => useFloorCraftStore.getState();

describe('saving', () => {
  let disk: Map<string, string>;
  let full: boolean;

  beforeEach(() => {
    vi.useFakeTimers();
    disk = new Map();
    full = false;
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => disk.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (full) throw new Error('QuotaExceededError');
        disk.set(k, v);
      },
    });
    const project = createStudioProject('space_default');
    useFloorCraftStore.setState({ projects: [project], activeProjectId: project.id, saveStatus: 'saved' });
  });
  afterEach(async () => {
    full = false;
    await flushPendingSave();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('writes the latest edit when flushed before the save delay', async () => {
    store().addCatalogItem('sofa-3seat', 0, 0);
    expect(store().saveStatus).toBe('saving');
    await flushPendingSave();
    const saved = await loadWorkspace();
    expect(saved?.projects[0].floors[0].items).toHaveLength(store().getActiveFloor()!.items.length);
    expect(store().saveStatus).toBe('saved');
  });

  it('reports a failed save and recovers on the next edit', async () => {
    full = true;
    store().addCatalogItem('sofa-3seat', 0, 0);
    await vi.advanceTimersByTimeAsync(300);
    expect(store().saveStatus).toBe('error');

    full = false;
    store().addCatalogItem('sofa-3seat', 1, 0);
    await vi.advanceTimersByTimeAsync(300);
    expect(store().saveStatus).toBe('saved');
  });

  it('keeps warning about a failed project after another one saves, and retries the failed one', async () => {
    const first = store().projects[0];
    const second = createStudioProject('space_default');
    useFloorCraftStore.setState({ projects: [first, second] });
    full = true;
    store().addCatalogItem('sofa-3seat', 0, 0);
    await vi.advanceTimersByTimeAsync(300);
    const edited = store().projects[0].floors[0].items.length;

    full = false;
    store().openProject(second.id);
    store().addCatalogItem('sofa-3seat', 0, 0);
    await vi.advanceTimersByTimeAsync(300);
    expect(store().saveStatus).toBe('error');

    await retryFailedSaves();
    expect(store().saveStatus).toBe('saved');
    const saved = (await loadWorkspace())?.projects.find((p) => p.id === first.id);
    expect(saved?.floors[0].items).toHaveLength(edited);
  });

  it('does not retry an older copy while a newer save is running', async () => {
    full = true;
    store().addCatalogItem('sofa-3seat', 0, 0);
    await vi.advanceTimersByTimeAsync(300);
    full = false;
    store().addCatalogItem('sofa-3seat', 1, 0);
    const newer = flushPendingSave();
    await Promise.all([newer, retryFailedSaves()]);
    const saved = await loadWorkspace();
    expect(saved?.projects[0].floors[0].items).toHaveLength(store().getActiveFloor()!.items.length);
  });

  it('does not bring back a project deleted while its save was pending', async () => {
    store().addCatalogItem('sofa-3seat', 0, 0);
    store().deleteProject(store().projects[0].id);
    await vi.advanceTimersByTimeAsync(300);
    expect((await loadWorkspace())?.projects ?? []).toEqual([]);
    expect(store().saveStatus).toBe('saved');
  });
});
