import React, { useEffect, useState } from 'react';
import {
  ArrowCounterClockwise,
  ArrowUUpLeft,
  ArrowUUpRight,
  Camera,
  CaretLeft,
  ChatCircleDots,
  Columns,
  Cube,
  CurrencyDollar,
  Cursor,
  DownloadSimple,
  Eyedropper,
  Hand,
  House,
  Keyboard,
  Palette,
  Plus,
  Ruler,
  Sparkle,
  Square,
  Stack,
  Trash,
  UsersThree,
  Wall,
} from '@phosphor-icons/react';
import { useFloorCraftStore } from '../core/store/useFloorCraftStore';
import { Canvas2D } from '../editor2d/Canvas2D';
import { CatalogDrawer } from '../features/catalog-drawer/CatalogDrawer';
import { InspectorPanel } from '../features/inspector/InspectorPanel';
import type { ToolId, ViewMode } from '../core/schema/types';
import { lazyModal, lazyView } from './lazyView';

const Scene3D = lazyView(() => import('../editor3d/Scene3D').then((m) => m.Scene3D));
const MoodboardView = lazyView(() =>
  import('../features/moodboard/MoodboardView').then((m) => m.MoodboardView)
);
const AiStudioModal = lazyModal(
  (s) => s.showAiModal,
  () => import('../features/ai-tools/AiStudioModal').then((m) => m.AiStudioModal)
);
const CollabModal = lazyModal(
  (s) => s.showCollabModal,
  () => import('../features/collab/CollabModal').then((m) => m.CollabModal)
);
const BudgetModal = lazyModal(
  (s) => s.showBudgetModal,
  () => import('../features/inspector/BudgetModal').then((m) => m.BudgetModal)
);
const RenderStudioModal = lazyModal(
  (s) => s.showRenderModal,
  () => import('../features/exports/RenderStudioModal').then((m) => m.RenderStudioModal)
);
const ExportModal = lazyModal(
  (s) => s.showExportModal,
  () => import('../features/exports/ExportModal').then((m) => m.ExportModal)
);
const ImportModelModal = lazyModal(
  (s) => s.showImportModelModal,
  () => import('../features/exports/UtilityModals').then((m) => m.ImportModelModal)
);
const BlueprintUnderlayModal = lazyModal(
  (s) => s.showUnderlayModal,
  () => import('../features/exports/UtilityModals').then((m) => m.BlueprintUnderlayModal)
);
const TrashDrawerModal = lazyModal(
  (s) => s.showTrashDrawer,
  () => import('../features/exports/UtilityModals').then((m) => m.TrashDrawerModal)
);
const ShortcutsModal = lazyModal(
  (s) => s.showShortcutsModal,
  () => import('../features/exports/UtilityModals').then((m) => m.ShortcutsModal)
);

export const StudioShell: React.FC = () => {
  const project = useFloorCraftStore((s) => s.getActiveProject());
  const floor = useFloorCraftStore((s) => s.getActiveFloor());
  const viewMode = useFloorCraftStore((s) => s.viewMode);
  const activeTool = useFloorCraftStore((s) => s.activeTool);
  const pastCount = useFloorCraftStore((s) => s.past.length);
  const futureCount = useFloorCraftStore((s) => s.future.length);
  const deletedCount = useFloorCraftStore((s) => s.deletedRecords.length);
  const collabStatus = useFloorCraftStore((s) => s.collabStatus);
  const collabPeers = useFloorCraftStore((s) => s.collabPeers);

  const {
    closeProject,
    renameProject,
    setViewMode,
    setActiveTool,
    setActiveFloor,
    addFloor,
    deleteFloor,
    undo,
    redo,
    deleteSelected,
    duplicateSelected,
    groupSelected,
    setModal,
  } = useFloorCraftStore();

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [floorMenuOpen, setFloorMenuOpen] = useState(false);

  // Global Studio Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod && key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      if ((mod && key === 'y') || (mod && e.shiftKey && key === 'z')) {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && key === 'd') {
        e.preventDefault();
        duplicateSelected();
        return;
      }
      if (mod && key === 'g') {
        e.preventDefault();
        groupSelected();
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        deleteSelected();
        return;
      }
      if (mod) return;

      const mode = useFloorCraftStore.getState().cameraMode;
      const vm = useFloorCraftStore.getState().viewMode;
      // Don't hijack WASD while in 3D Walkthrough
      if ((vm === '3d' || vm === 'split') && mode === 'walkthrough' && ['w', 'a', 's', 'd', 'q', 'e'].includes(key)) {
        return;
      }

      const toolMap: Record<string, ToolId> = {
        v: 'select',
        h: 'pan',
        w: 'wall',
        c: 'curved-wall',
        r: 'room',
        s: 'split-wall',
        d: 'door',
        n: 'window',
        m: 'ruler',
        i: 'eyedropper',
      };
      if (toolMap[key]) {
        setActiveTool(toolMap[key]);
        return;
      }
      if (key === '1') setViewMode('2d');
      else if (key === '2') setViewMode('3d');
      else if (key === '3') setViewMode('split');
      else if (key === '4') setViewMode('moodboard');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo, duplicateSelected, groupSelected, deleteSelected, setActiveTool, setViewMode]);

  if (!project || !floor) return null;

  const viewTabs: Array<{ id: ViewMode; label: string; icon: React.ReactNode }> = [
    { id: '2d', label: '2D Plan', icon: <Square size={14} /> },
    { id: '3d', label: '3D Studio', icon: <Cube size={14} /> },
    { id: 'split', label: 'Split', icon: <Columns size={14} /> },
    { id: 'moodboard', label: 'Moodboard', icon: <Palette size={14} /> },
  ];

  const quickTools: Array<{ id: ToolId; label: string; icon: React.ReactNode; shortcut: string }> = [
    { id: 'select', label: 'Select', icon: <Cursor size={15} />, shortcut: 'V' },
    { id: 'pan', label: 'Pan', icon: <Hand size={15} />, shortcut: 'H' },
    { id: 'wall', label: 'Wall', icon: <Wall size={15} />, shortcut: 'W' },
    { id: 'ruler', label: 'Ruler', icon: <Ruler size={15} />, shortcut: 'M' },
    { id: 'eyedropper', label: 'Eyedropper', icon: <Eyedropper size={15} />, shortcut: 'I' },
    { id: 'comment', label: 'Comment Pin', icon: <ChatCircleDots size={15} />, shortcut: 'P' },
  ];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f6f7f8]">
      {/* Studio Top Bar */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#e2e5e9] bg-white px-3">
        {/* Left: Back + Brand + Project Name + Floor Switcher */}
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={closeProject}
            className="fc-transition flex items-center gap-1.5 rounded-xl border border-[#e2e5e9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111315] hover:bg-[#f1f3f5]"
            title="Back to workspace dashboard"
          >
            <CaretLeft size={14} weight="bold" />
            <House size={15} className="text-[#20bd57]" weight="bold" />
            <span className="hidden sm:inline">Projects</span>
          </button>

          {editingTitle ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                renameProject(project.id, titleDraft);
                setEditingTitle(false);
              }}
            >
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={() => {
                  renameProject(project.id, titleDraft);
                  setEditingTitle(false);
                }}
                autoFocus
                className="w-40 rounded-lg border border-[#20bd57] px-2 py-1 text-sm font-bold text-[#111315] focus:outline-none"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setTitleDraft(project.name);
                setEditingTitle(true);
              }}
              className="max-w-44 truncate rounded-lg px-2 py-1 text-sm font-bold text-[#111315] hover:bg-[#f1f3f5]"
              title="Click to rename project"
            >
              {project.name}
            </button>
          )}

          {/* Floor Switcher */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setFloorMenuOpen((v) => !v)}
              className="fc-transition flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#e2e5e9] bg-[#f8f9fb] px-2.5 py-1.5 text-xs font-semibold text-[#111315] hover:border-[#b9c2cc]"
            >
              <Stack size={14} className="text-[#20bd57]" />
              <span>{floor.name}</span>
              <span className="fc-mono text-[10px] text-[#6b7280]">
                ({project.floors.length})
              </span>
            </button>

            {floorMenuOpen && (
              <div className="absolute left-0 top-full z-40 mt-1.5 w-56 rounded-xl border border-[#e2e5e9] bg-white p-1.5 shadow-lg">
                <div className="space-y-1">
                  {project.floors.map((fl) => (
                    <div
                      key={fl.id}
                      className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                        fl.id === floor.id
                          ? 'bg-[#e9f9ef] font-bold text-[#116431]'
                          : 'font-medium text-[#374151] hover:bg-[#f1f3f5]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveFloor(fl.id);
                          setFloorMenuOpen(false);
                        }}
                        className="flex-1 text-left"
                      >
                        {fl.name}
                      </button>
                      {project.floors.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteFloor(fl.id)}
                          className="rounded p-1 text-[#9ca3af] hover:text-[#dc2626]"
                          title={`Delete ${fl.name}`}
                        >
                          <Trash size={12} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-1.5 border-t border-[#eceff2] pt-1.5 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      addFloor(true);
                      setFloorMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#111315] hover:bg-[#f1f3f5]"
                  >
                    <Plus size={13} className="text-[#20bd57]" />
                    Add floor (copy walls)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      addFloor(false);
                      setFloorMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#5f6670] hover:bg-[#f1f3f5]"
                  >
                    <Plus size={13} />
                    Add empty floor
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Center: View Mode Tabs + Quick 2D CAD Tools */}
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-xl border border-[#e2e5e9] bg-[#f1f3f5] p-1">
            {viewTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`fc-transition flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  viewMode === tab.id
                    ? 'bg-[#111315] text-white shadow-xs'
                    : 'text-[#4b5563] hover:text-[#111315]'
                }`}
              >
                {tab.icon}
                <span className="hidden md:inline">{tab.label}</span>
              </button>
            ))}
          </div>

          {(viewMode === '2d' || viewMode === 'split') && (
            <div className="hidden xl:flex items-center gap-0.5 rounded-xl border border-[#e2e5e9] bg-white p-1">
              {quickTools.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTool(t.id)}
                  className={`fc-transition rounded-lg p-1.5 ${
                    activeTool === t.id
                      ? 'bg-[#e9f9ef] text-[#116431]'
                      : 'text-[#4b5563] hover:bg-[#f1f3f5]'
                  }`}
                  title={`${t.label} (${t.shortcut})`}
                  aria-label={t.label}
                >
                  {t.icon}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Undo/Redo, Trash, Budget, Render, Export, Shortcuts */}
        <div className="flex items-center gap-1.5">
          <div className="flex items-center rounded-xl border border-[#e2e5e9] bg-white p-0.5">
            <button
              type="button"
              onClick={undo}
              disabled={pastCount === 0}
              className="rounded-lg p-1.5 text-[#374151] hover:bg-[#f1f3f5] disabled:opacity-35"
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
            >
              <ArrowUUpLeft size={15} />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={futureCount === 0}
              className="rounded-lg p-1.5 text-[#374151] hover:bg-[#f1f3f5] disabled:opacity-35"
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
            >
              <ArrowUUpRight size={15} />
            </button>
            <button
              type="button"
              onClick={() => setModal('trash', true)}
              className="relative rounded-lg p-1.5 text-[#374151] hover:bg-[#f1f3f5]"
              title="Restore deleted items"
              aria-label="Restore deleted items"
            >
              <ArrowCounterClockwise size={15} />
              {deletedCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#20bd57] text-[9px] font-bold text-white">
                  {deletedCount}
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setModal('ai', true)}
            className="fc-transition flex items-center gap-1 whitespace-nowrap rounded-xl border border-[#20bd57]/50 bg-[#e9f9ef] px-2.5 py-1.5 text-xs font-semibold text-[#116431] hover:bg-[#d5f5e1]"
            title="AI Blueprint Vectorizer, Smart Auto Furnish & Design Copilot"
          >
            <Sparkle size={14} weight="fill" />
            <span className="hidden lg:inline">AI Studio</span>
          </button>

          <button
            type="button"
            onClick={() => setModal('collab', true)}
            className={`fc-transition flex items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
              collabStatus === 'connected'
                ? 'border-[#20bd57] bg-[#e9f9ef] text-[#116431]'
                : 'border-[#e2e5e9] bg-white text-[#111315] hover:border-[#20bd57]'
            }`}
            title="Live multiplayer collaboration & spatial comments"
          >
            <UsersThree size={15} />
            <span className="hidden lg:inline">
              {collabStatus === 'connected' ? `Live (${collabPeers.length})` : 'Share'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setModal('budget', true)}
            className="fc-transition flex items-center gap-1 whitespace-nowrap rounded-xl border border-[#e2e5e9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111315] hover:border-[#20bd57]"
            title="Shopping list & budget calculator"
          >
            <CurrencyDollar size={15} className="text-[#20bd57]" />
            <span className="hidden xl:inline">Budget</span>
          </button>

          <button
            type="button"
            onClick={() => setModal('render', true)}
            className="fc-transition flex items-center gap-1 whitespace-nowrap rounded-xl border border-[#e2e5e9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111315] hover:border-[#20bd57]"
            title="HD/4K Render & 360° Panorama Studio"
          >
            <Camera size={15} />
            <span className="hidden xl:inline">Render</span>
          </button>

          <button
            type="button"
            onClick={() => setModal('export', true)}
            className="fc-transition flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#20bd57] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#199f47] active:scale-[0.98]"
          >
            <DownloadSimple size={14} weight="bold" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={() => setModal('shortcuts', true)}
            className="rounded-xl border border-[#e2e5e9] bg-white p-1.5 text-[#5f6670] hover:bg-[#f1f3f5] hover:text-[#111315]"
            title="Keyboard shortcuts"
            aria-label="Keyboard shortcuts"
          >
            <Keyboard size={15} />
          </button>
        </div>
      </header>

      {/* Main Studio Body */}
      <div className="flex flex-1 overflow-hidden">
        {viewMode !== 'moodboard' && <CatalogDrawer />}

        <main className="relative flex flex-1 overflow-hidden">
          {viewMode === '2d' && <Canvas2D />}
          {viewMode === '3d' && <Scene3D />}
          {viewMode === 'split' && (
            <div className="grid h-full w-full grid-cols-1 lg:grid-cols-2">
              <div className="h-full w-full border-b border-[#d5dae0] lg:border-b-0 lg:border-r">
                <Canvas2D />
              </div>
              <div className="h-full w-full">
                <Scene3D />
              </div>
            </div>
          )}
          {viewMode === 'moodboard' && <MoodboardView />}
        </main>

        {viewMode !== 'moodboard' && <InspectorPanel />}
      </div>

      {/* Studio Modals */}
      <AiStudioModal />
      <CollabModal />
      <BudgetModal />
      <RenderStudioModal />
      <ExportModal />
      <ImportModelModal />
      <BlueprintUnderlayModal />
      <TrashDrawerModal />
      <ShortcutsModal />
    </div>
  );
};
