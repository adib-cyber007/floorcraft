import React from 'react';
import { CheckCircle, CircleNotch, WarningCircle } from '@phosphor-icons/react';
import { saveProjectToDb } from '../core/store/persistence';
import { useFloorCraftStore } from '../core/store/useFloorCraftStore';

export const SaveIndicator: React.FC = () => {
  const status = useFloorCraftStore((s) => s.saveStatus);
  if (status === 'error') return null;

  const label = status === 'saving' ? 'Saving' : 'Saved';
  return (
    <span
      className="flex shrink-0 items-center text-[#5f6670]"
      title={status === 'saving' ? 'Saving to this browser' : 'All changes saved in this browser'}
    >
      {status === 'saving' ? <CircleNotch size={14} /> : <CheckCircle size={14} />}
      <span className="sr-only">{label}</span>
    </span>
  );
};

export const SaveErrorBanner: React.FC = () => {
  const status = useFloorCraftStore((s) => s.saveStatus);
  if (status !== 'error') return null;

  return (
    <div
      role="alert"
      className="flex shrink-0 items-center justify-center gap-2 border-b border-[#fecaca] bg-[#fef2f2] px-3 py-1.5 text-xs font-semibold text-[#991b1b]"
    >
      <WarningCircle size={14} weight="bold" />
      Your latest changes are not saved in this browser.
      <button
        type="button"
        onClick={() => {
          const project = useFloorCraftStore.getState().getActiveProject();
          if (project) void saveProjectToDb(project);
        }}
        className="underline"
      >
        Retry
      </button>
    </div>
  );
};
