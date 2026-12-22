import { afterEach, expect, it, vi } from 'vitest';
import { ensureRoomToken } from './roomAccess';

afterEach(() => vi.unstubAllGlobals());

it('does not claim a plan when the browser cannot keep the owner token', async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
    removeItem: () => {},
  });
  await expect(ensureRoomToken('http://localhost:4175', 'proj_1')).rejects.toThrow('cannot store access');
  expect(fetchMock).not.toHaveBeenCalled();
});
