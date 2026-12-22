import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApartmentProject, createStudioProject } from '../schema/templates';
import type { CommentPin } from '../schema/types';
import * as persistence from './persistence';
import { useFloorCraftStore } from './useFloorCraftStore';

const store = () => useFloorCraftStore.getState();
const mine = createStudioProject('space_mine');
const shared = createApartmentProject('space_mine');

beforeEach(() => {
  vi.useFakeTimers();
  useFloorCraftStore.setState({ projects: [shared, mine] });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('saves comments that arrive while the shared plan is closed', () => {
  store().openProject(mine.id);
  const save = vi.spyOn(persistence, 'saveProjectToDb');
  const comments = [{ id: 'cmt_1', text: 'Move the sofa' }] as CommentPin[];
  store().syncCommentsFromRemote(shared.id, comments);
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ id: shared.id, comments }));
});

it('drops undo steps from before joining, so undo cannot overwrite the room', () => {
  store().openProject(shared.id);
  store().addCatalogItem('sofa-3seat', 0, 0);
  expect(store().past).toHaveLength(1);
  store().openSharedProject(shared.id, { ...shared, name: 'Live version' });
  store().undo();
  expect(store().getActiveProject()?.name).toBe('Live version');
});

it('saves the newest version when comments and a plan update arrive together', async () => {
  store().openProject(shared.id);
  const save = vi.spyOn(persistence, 'saveProjectToDb');
  const comments = [{ id: 'cmt_1', text: 'Move the sofa' }] as CommentPin[];
  store().syncCommentsFromRemote(shared.id, comments);
  store().applyRemoteProject(shared.id, { ...shared, comments, name: 'Newest version' });
  await vi.advanceTimersByTimeAsync(300);
  expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'Newest version' }));
});
