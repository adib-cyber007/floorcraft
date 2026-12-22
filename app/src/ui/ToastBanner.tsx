import React from 'react';
import { CheckCircle, Info, WarningCircle, X } from '@phosphor-icons/react';
import { useFloorCraftStore, type ToastNotice } from '../core/store/useFloorCraftStore';

const Toast: React.FC<{ toast: ToastNotice; onDismiss: () => void }> = ({ toast, onDismiss }) => {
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
      className={`fc-transition pointer-events-auto flex items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-semibold shadow-md ${palette}`}
    >
      <Icon size={16} weight="bold" />
      <span>{toast.message}</span>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action?.run();
            onDismiss();
          }}
          className="font-bold underline"
        >
          {toast.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        className="ml-1 rounded-full p-0.5 opacity-60 hover:opacity-100"
        aria-label="Dismiss notification"
      >
        <X size={13} />
      </button>
    </div>
  );
};

export const ToastBanner: React.FC = () => {
  const toast = useFloorCraftStore((s) => s.toast);
  const actionToasts = useFloorCraftStore((s) => s.actionToasts);
  const clearToast = useFloorCraftStore((s) => s.clearToast);
  const dismissActionToast = useFloorCraftStore((s) => s.dismissActionToast);
  if (!toast && actionToasts.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2"
    >
      {actionToasts.map((t) => (
        <Toast key={t.id} toast={t} onDismiss={() => dismissActionToast(t.id)} />
      ))}
      {toast && <Toast key={toast.id} toast={toast} onDismiss={clearToast} />}
    </div>
  );
};
