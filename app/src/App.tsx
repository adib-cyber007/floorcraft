import React, { useEffect, useRef } from 'react';
import { useFloorCraftStore } from './core/store/useFloorCraftStore';
import type { ViewMode } from './core/schema/types';
import { WorkspaceDashboard } from './features/workspace/WorkspaceDashboard';
import { StudioShell } from './ui/StudioShell';
import { ToastBanner } from './ui/ToastBanner';

export const App: React.FC = () => {
  const hydrated = useFloorCraftStore((s) => s.hydrated);
  const activeProjectId = useFloorCraftStore((s) => s.activeProjectId);
  const projects = useFloorCraftStore((s) => s.projects);
  const initWorkspace = useFloorCraftStore((s) => s.initWorkspace);
  const openProject = useFloorCraftStore((s) => s.openProject);
  const setViewMode = useFloorCraftStore((s) => s.setViewMode);
  const deepLinkApplied = useRef(false);

  useEffect(() => {
    void initWorkspace();
  }, [initWorkspace]);

  useEffect(() => {
    if (!hydrated || deepLinkApplied.current || projects.length === 0) return;
    deepLinkApplied.current = true;
    const params = new URLSearchParams(window.location.search);
    const demo = params.get('demo');
    const view = params.get('view') as ViewMode | null;
    if (demo) {
      const match =
        projects.find((p) => p.name.toLowerCase().includes(demo.toLowerCase())) ?? projects[0];
      if (match) {
        openProject(match.id);
        if (view && ['2d', '3d', 'split', 'moodboard'].includes(view)) {
          setViewMode(view);
        }
      }
    }
  }, [hydrated, projects, openProject, setViewMode]);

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
    <div className="h-full w-full overflow-hidden">
      {activeProjectId ? <StudioShell /> : <WorkspaceDashboard />}
      <ToastBanner />
    </div>
  );
};

export default App;
