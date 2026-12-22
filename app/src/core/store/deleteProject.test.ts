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
    });
  });
  afterEach(() => vi.useRealTimers());

  it('can be undone, putting the project back in place', () => {
    const before = store().projects;
    store().deleteProject(before[0].id);
    expect(store().projects).toEqual([before[1]]);

    store().toast?.action?.run();
    expect(store().projects).toEqual(before);
    expect(store().toast).toBeNull();
  });

  it('keeps the undo option visible longer than a normal message', () => {
    store().deleteProject(store().projects[0].id);
    vi.advanceTimersByTime(9000);
    expect(store().toast?.action?.label).toBe('Undo');
    vi.advanceTimersByTime(1000);
    expect(store().toast).toBeNull();
  });
});
