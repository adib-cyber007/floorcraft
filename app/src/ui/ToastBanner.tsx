import React from 'react';
import { CheckCircle, Info, WarningCircle, X } from '@phosphor-icons/react';
import { useFloorCraftStore } from '../core/store/useFloorCraftStore';

export const ToastBanner: React.FC = () => {
  const toast = useFloorCraftStore((s) => s.toast);
  const clearToast = useFloorCraftStore((s) => s.clearToast);
  if (!toast) return null;

  const palette =
    toast.tone === 'success'
      ? 'border-[#bbf7d0] bg-[#f0fdf4] text-[#14532d]'
      : toast.tone === 'error'
        ? 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b]'
        : 'border-[#d5dae0] bg-white text-[#111315]';

  const Icon =
    toast.tone === 'success'
      ? CheckCircle
      : toast.tone === 'error'
        ? WarningCircle
        : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fc-transition fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-semibold shadow-md ${palette}`}
    >
      <Icon size={16} weight="bold" />
      <span>{toast.message}</span>
      {toast.action && (
        <button type="button" onClick={toast.action.run} className="font-bold underline">
          {toast.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={clearToast}
        className="ml-1 rounded-full p-0.5 opacity-60 hover:opacity-100"
        aria-label="Dismiss notification"
      >
        <X size={13} />
      </button>
    </div>
  );
};
