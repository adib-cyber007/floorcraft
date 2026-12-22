import React, { useEffect, useRef } from 'react';
import { flushPendingSave, useFloorCraftStore } from './core/store/useFloorCraftStore';
import type { AppScreen, CollabRole, ViewMode } from './core/schema/types';
import { collabManager } from './features/collab/collabManager';
import { GalleryView } from './features/portal/GalleryView';
import { LandingPage } from './features/portal/LandingPage';
import { WorkspaceDashboard } from './features/workspace/WorkspaceDashboard';
import { StudioShell } from './ui/StudioShell';
import { ToastBanner } from './ui/ToastBanner';

export const App: React.FC = () => {
  const hydrated = useFloorCraftStore((s) => s.hydrated);
  const appScreen = useFloorCraftStore((s) => s.appScreen);
  const activeProjectId = useFloorCraftStore((s) => s.activeProjectId);
  const projects = useFloorCraftStore((s) => s.projects);
  const initWorkspace = useFloorCraftStore((s) => s.initWorkspace);
  const openProject = useFloorCraftStore((s) => s.openProject);
  const setAppScreen = useFloorCraftStore((s) => s.setAppScreen);
  const setViewMode = useFloorCraftStore((s) => s.setViewMode);
  const setModal = useFloorCraftStore((s) => s.setModal);
  const createProjectFromTemplate = useFloorCraftStore((s) => s.createProjectFromTemplate);
  const deepLinkApplied = useRef(false);

  useEffect(() => {
    void initWorkspace();
  }, [initWorkspace]);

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

  useEffect(() => {
    if (!hydrated || deepLinkApplied.current || projects.length === 0) return;
    deepLinkApplied.current = true;
    const params = new URLSearchParams(window.location.search);
    const screen = params.get('screen') as AppScreen | null;
    const demo = params.get('demo');
    const view = params.get('view') as ViewMode | null;
    const modal = params.get('modal');
    const room = params.get('room');
    const role = (params.get('role') as CollabRole | null) || 'edit';
    const server = params.get('server') || 'http://127.0.0.1:4175';

    if (room) {
      const existing = projects.find((p) => p.id === room) ?? projects[0];
      if (existing) openProject(existing.id);
      collabManager.connect(server, room, 'Guest Collaborator', role, '#2563eb');
      return;
    }

    if (demo) {
      const match =
        projects.find((p) => p.name.toLowerCase().includes(demo.toLowerCase())) ?? projects[0];
      if (match) {
        openProject(match.id);
        if (view && ['2d', '3d', 'split', 'moodboard'].includes(view)) {
          setViewMode(view);
        }
        if (modal === 'ai' || modal === 'collab' || modal === 'budget') {
          setModal(modal, true);
        }
      }
      return;
    }

    if (screen && ['portal', 'gallery', 'dashboard'].includes(screen)) {
      setAppScreen(screen);
    }
  }, [hydrated, projects, openProject, setAppScreen, setViewMode, setModal]);

  if (!hydrated) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#f6f7f8] p-8">
        <div className="w-full max-w-md space-y-3 rounded-2xl border border-[#e2e5e9] bg-white p-6">
          <div className="h-5 w-40 animate-pulse rounded-lg bg-[#e5e7eb]" />
          <div className="h-3 w-64 animate-pulse rounded bg-[#f1f3f5]" />
          <div className="grid grid-cols-2 gap-3 pt-3">
            <div className="h-24 animate-pulse rounded-xl bg-[#f1f3f5]" />
            <div className="h-24 animate-pulse rounded-xl bg-[#f1f3f5]" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={appScreen === 'studio' || appScreen === 'dashboard' ? 'h-full w-full overflow-hidden' : 'min-h-full w-full overflow-y-auto'}>
      {appScreen === 'studio' && activeProjectId ? (
        <StudioShell />
      ) : appScreen === 'portal' ? (
        <LandingPage
          onLaunchWorkspace={() => setAppScreen('dashboard')}
          onOpenGallery={() => setAppScreen('gallery')}
          onQuickStartStudio={() => {
            if (projects[0]) openProject(projects[0].id);
            else createProjectFromTemplate('tpl-studio');
          }}
        />
      ) : appScreen === 'gallery' ? (
        <GalleryView onBack={() => setAppScreen('dashboard')} />
      ) : (
        <WorkspaceDashboard />
      )}
      <ToastBanner />
    </div>
  );
};

export default App;
