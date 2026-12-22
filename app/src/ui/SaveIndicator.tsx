import React from 'react';
import { CheckCircle, CircleNotch, WarningCircle } from '@phosphor-icons/react';
import { saveProjectToDb } from '../core/store/persistence';
import { useFloorCraftStore } from '../core/store/useFloorCraftStore';

export const SaveIndicator: React.FC = () => {
  const status = useFloorCraftStore((s) => s.saveStatus);

  if (status === 'error') {
    return (
      <button
        type="button"
        onClick={() => {
          const project = useFloorCraftStore.getState().getActiveProject();
          if (project) void saveProjectToDb(project);
        }}
        className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-[#fef2f2] px-2 py-1 text-xs font-semibold text-[#991b1b] hover:bg-[#fee2e2]"
        title="Your latest changes are not saved in this browser. Click to try again."
      >
        <WarningCircle size={14} weight="bold" />
        Save failed. Retry
      </button>
    );
  }

  const label = status === 'saving' ? 'Saving' : 'Saved';
  return (
    <span
      className="flex shrink-0 items-center gap-1 text-xs text-[#5f6670]"
      title={status === 'saving' ? 'Saving to this browser' : 'All changes saved in this browser'}
    >
      {status === 'saving' ? <CircleNotch size={14} /> : <CheckCircle size={14} />}
      <span className="hidden 2xl:inline">{label}</span>
      <span className="sr-only 2xl:hidden">{label}</span>
    </span>
  );
};
