import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApartmentProject, createStudioProject } from '../schema/templates';
import { useFloorCraftStore } from './useFloorCraftStore';

const store = () => useFloorCraftStore.getState();

describe('deleting a project', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useFloorCraftStore.setState({
      projects: [createStudioProject('s'), createApartmentProject('s')],
      toast: null,
      actionToasts: [],
    });
  });
  afterEach(() => vi.useRealTimers());

  it('can be undone, putting the project back in place', () => {
    const before = store().projects;
    store().deleteProject(before[0].id);
    expect(store().projects).toEqual([before[1]]);

    store().actionToasts[0].action?.run();
    expect(store().projects).toEqual(before);
  });

  it('keeps the undo option visible longer than a normal message', () => {
    store().deleteProject(store().projects[0].id);
    vi.advanceTimersByTime(9000);
    expect(store().actionToasts[0].action?.label).toBe('Undo');
    vi.advanceTimersByTime(1000);
    expect(store().actionToasts).toEqual([]);
  });

  it('keeps each undo available after later deletes and messages', () => {
    const [first, second] = store().projects;
    store().deleteProject(first.id);
    store().deleteProject(second.id);
    store().notify('Something else');

    for (const t of store().actionToasts) t.action?.run();
    expect(new Set(store().projects)).toEqual(new Set([first, second]));
  });

  it('keeps a newer copy that a live room already restored', () => {
    const [first, second] = store().projects;
    store().deleteProject(first.id);
    const newer = { ...first, name: 'Edited by a teammate' };
    useFloorCraftStore.setState({ projects: [newer, second] });

    store().actionToasts[0].action?.run();
    expect(store().projects).toEqual([newer, second]);
  });
});
