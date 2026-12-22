import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStudioProject } from '../schema/templates';
import type { Project } from '../schema/types';
import { registerProjectBroadcastHook, useFloorCraftStore } from './useFloorCraftStore';

const store = () => useFloorCraftStore.getState();
const itemCount = (p: Project) => p.floors[0].items.length;

describe('undo and redo', () => {
  const sent: Project[] = [];

  beforeEach(() => {
    vi.useFakeTimers();
    sent.length = 0;
    registerProjectBroadcastHook((p) => sent.push(p));
    const project = createStudioProject('space_default');
    useFloorCraftStore.setState({ projects: [project] });
    store().openProject(project.id);
  });
  afterEach(() => {
    registerProjectBroadcastHook(null);
    vi.useRealTimers();
  });

  it('sends undone and redone plans to collaborators', () => {
    const start = itemCount(store().getActiveProject()!);
    store().addCatalogItem('sofa-3seat', 0, 0);
    store().undo();
    store().redo();
    expect(sent.map(itemCount)).toEqual([start + 1, start, start + 1]);
  });

  it('keeps comments, saved views and settings changed after the undone edit', () => {
    store().addCatalogItem('sofa-3seat', 0, 0);
    const floorId = store().getActiveFloor()!.id;
    store().addCommentPin(floorId, 1, 1, 'Move this wall?');
    const cameras = store().getActiveProject()!.cameras.length;
    store().addCameraBookmark({
      name: 'Sofa',
      position: { x: 1, y: 1, z: 1 },
      target: { x: 0, y: 0, z: 0 },
      fov: 48,
      mode: 'orbit',
    });
    store().setUnits('imperial');
    store().updateEnvironment({ skyPreset: 'evening' });
    store().undo();
    expect(store().getActiveProject()).toMatchObject({ units: 'imperial', environment: { skyPreset: 'evening' } });
    expect(store().getActiveProject()!.comments?.map((c) => c.text)).toContain('Move this wall?');
    expect(store().getActiveProject()!.cameras).toHaveLength(cameras + 1);
  });
});
