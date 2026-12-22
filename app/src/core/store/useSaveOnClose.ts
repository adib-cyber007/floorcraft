import { useEffect } from 'react';
import { flushPendingSave, useFloorCraftStore } from './useFloorCraftStore';

/** Saves pending edits when the page closes and warns if the last save failed. */
export function useSaveOnClose() {
  useEffect(() => {
    const flush = () => void flushPendingSave();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    const warnIfUnsaved = (e: BeforeUnloadEvent) => {
      if (useFloorCraftStore.getState().saveStatus === 'error') e.preventDefault();
    };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', warnIfUnsaved);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', warnIfUnsaved);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
}
