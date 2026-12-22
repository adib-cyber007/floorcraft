import React, { lazy, Suspense, useEffect, useState } from 'react';
import { useFloorCraftStore } from '../core/store/useFloorCraftStore';

type StoreState = ReturnType<typeof useFloorCraftStore.getState>;
type ModalFlag = Extract<keyof StoreState, `show${string}`>;

const Loading: React.FC<{ className: string }> = ({ className }) => (
  <div role="status" className={`flex items-center justify-center text-xs font-semibold text-[#5f6670] ${className}`}>
    <span className="rounded-xl border border-[#e2e5e9] bg-white px-3 py-2">Loading…</span>
  </div>
);

/** Catches a failed download, such as going offline or a new release replacing the old files. */
class LoadBoundary extends React.Component<
  { className: string; onClose?: () => void; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className={`flex items-center justify-center p-6 ${this.props.className}`}>
        <div className="flex items-center gap-3 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-xs font-semibold text-[#991b1b]">
          This part of FloorCraft didn’t load.
          <button type="button" onClick={() => window.location.reload()} className="underline">
            Reload
          </button>
          {this.props.onClose && (
            <button type="button" onClick={this.props.onClose} className="underline">
              Close
            </button>
          )}
        </div>
      </div>
    );
  }
}

/** Downloads a full-size view the first time it is shown. */
export function lazyView<P extends object>(load: () => Promise<React.ComponentType<P>>): React.FC<P> {
  const View = lazy(async () => ({ default: (await load()) as React.ComponentType<object> }));
  const className = 'h-full w-full';
  return (props) => (
    <LoadBoundary className={className}>
      <Suspense fallback={<Loading className={className} />}>
        <View {...props} />
      </Suspense>
    </LoadBoundary>
  );
}

/** Downloads a modal the first time it opens, then keeps it mounted so its form state survives closing. */
export function lazyModal(flag: ModalFlag, load: () => Promise<React.ComponentType>): React.FC {
  const Modal = lazy(async () => ({ default: await load() }));
  const className = 'fixed inset-0 z-50 bg-black/30';
  return () => {
    const open = useFloorCraftStore((s) => s[flag]);
    const [opened, setOpened] = useState(open);
    useEffect(() => {
      if (open) setOpened(true);
    }, [open]);
    if (!open && !opened) return null;

    const close = () => {
      setOpened(false);
      useFloorCraftStore.setState({ [flag]: false });
    };
    return (
      <LoadBoundary className={className} onClose={close}>
        <Suspense fallback={<Loading className={className} />}>
          <Modal />
        </Suspense>
      </LoadBoundary>
    );
  };
}
