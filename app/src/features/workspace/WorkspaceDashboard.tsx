import React, { useMemo, useRef, useState } from 'react';
import {
  Compass,
  Copy,
  Cube,
  DownloadSimple,
  Folder as FolderIcon,
  FolderPlus,
  Globe,
  House,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  SquaresFour,
  Stack,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react';
import { formatArea } from '../../core/geometry/units';
import { STARTER_TEMPLATES } from '../../core/schema/templates';
import { validateImportedProject } from '../../core/store/persistence';
import { useFloorCraftStore } from '../../core/store/useFloorCraftStore';
import type { Project } from '../../core/schema/types';
import { FloorMiniPreview } from './FloorMiniPreview';

export const WorkspaceDashboard: React.FC = () => {
  const {
    spaces,
    folders,
    projects,
    openProject,
    createProjectFromTemplate,
    duplicateProject,
    deleteProject,
    renameProject,
    importProjectJson,
    createSpace,
    createFolder,
    setAppScreen,
    notify,
  } = useFloorCraftStore();

  const [selectedSpaceId, setSelectedSpaceId] = useState<string>('all');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [newSpaceName, setNewSpaceName] = useState('');
  const [showSpaceInput, setShowSpaceInput] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [showFolderInput, setShowFolderInput] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (selectedSpaceId !== 'all' && p.spaceId !== selectedSpaceId) return false;
      if (selectedFolderId && p.folderId !== selectedFolderId) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [projects, selectedSpaceId, selectedFolderId, searchQuery]);

  const activeSpaceFolders = useMemo(() => {
    if (selectedSpaceId === 'all') return folders;
    return folders.filter((f) => f.spaceId === selectedSpaceId);
  }, [folders, selectedSpaceId]);

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const valid = validateImportedProject(parsed);
      if (!valid) {
        notify('Import failed. Select a valid FloorCraft JSON project file.', 'error');
        return;
      }
      importProjectJson(valid);
    } catch {
      notify('Could not read file. Verify it is valid JSON.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleExportJson = (project: Project) => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.floorcraft.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${project.name} JSON`, 'success');
  };

  const projectTotalArea = (p: Project) =>
    p.floors.reduce((acc, f) => acc + f.rooms.reduce((rAcc, r) => rAcc + r.area, 0), 0);

  return (
    <div className="flex h-full w-full flex-col bg-[#f6f7f8] text-[#111315] lg:flex-row">
      {/* Left Navigation Sidebar */}
      <aside className="flex w-full shrink-0 flex-col border-b border-[#e2e5e9] bg-white lg:w-64 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111315] text-[#25e459]">
              <House size={20} weight="bold" />
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-[#111315]">FloorCraft</div>
              <div className="text-xs text-[#5f6670]">2D & 3D Design Studio</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-3" aria-label="Workspace navigation">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setSelectedSpaceId('all');
                setSelectedFolderId(null);
              }}
              className={`fc-transition flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#20bd57] ${
                selectedSpaceId === 'all' && !selectedFolderId
                  ? 'bg-[#111315] text-white'
                  : 'text-[#374151] hover:bg-[#f1f3f5]'
              }`}
            >
              <span className="flex items-center gap-2">
                <SquaresFour size={18} weight="regular" />
                All projects
              </span>
              <span className="fc-mono text-xs opacity-75">{projects.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setAppScreen('gallery')}
              className="fc-transition flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[#374151] hover:bg-[#f1f3f5] focus:outline-none focus:ring-2 focus:ring-[#20bd57]"
            >
              <Compass size={18} weight="regular" />
              Community gallery
            </button>
            <button
              type="button"
              onClick={() => setAppScreen('portal')}
              className="fc-transition flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[#374151] hover:bg-[#f1f3f5] focus:outline-none focus:ring-2 focus:ring-[#20bd57]"
            >
              <Globe size={18} weight="regular" />
              Platform portal
            </button>
          </div>

          {/* Spaces */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
                Spaces
              </span>
              <button
                type="button"
                onClick={() => setShowSpaceInput((v) => !v)}
                className="fc-transition rounded-lg p-1 text-[#5f6670] hover:bg-[#f1f3f5] hover:text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#20bd57]"
                title="Create new space"
                aria-label="Create new space"
              >
                <Plus size={14} weight="bold" />
              </button>
            </div>

            {showSpaceInput && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newSpaceName.trim()) {
                    createSpace(newSpaceName);
                    setNewSpaceName('');
                    setShowSpaceInput(false);
                  }
                }}
                className="flex gap-2 px-2"
              >
                <input
                  type="text"
                  value={newSpaceName}
                  onChange={(e) => setNewSpaceName(e.target.value)}
                  placeholder="Space name"
                  className="w-full rounded-lg border border-[#d5dae0] bg-white px-2 py-1.5 text-xs focus:border-[#20bd57] focus:outline-none"
                  autoFocus
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#20bd57] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#199f47]"
                >
                  Add
                </button>
              </form>
            )}

            <div className="space-y-1">
              {spaces.map((sp) => {
                const count = projects.filter((p) => p.spaceId === sp.id).length;
                const active = selectedSpaceId === sp.id && !selectedFolderId;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => {
                      setSelectedSpaceId(sp.id);
                      setSelectedFolderId(null);
                    }}
                    className={`fc-transition flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#20bd57] ${
                      active ? 'bg-[#e9f9ef] text-[#116431]' : 'text-[#374151] hover:bg-[#f1f3f5]'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: sp.color }}
                      />
                      <span className="truncate">{sp.name}</span>
                    </span>
                    <span className="fc-mono text-xs text-[#6b7280]">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Folders */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
                Folders
              </span>
              <button
                type="button"
                onClick={() => setShowFolderInput((v) => !v)}
                className="fc-transition rounded-lg p-1 text-[#5f6670] hover:bg-[#f1f3f5] hover:text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#20bd57]"
                title="Create new folder"
                aria-label="Create new folder"
              >
                <FolderPlus size={15} weight="regular" />
              </button>
            </div>

            {showFolderInput && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const targetSpace = selectedSpaceId === 'all' ? spaces[0]?.id : selectedSpaceId;
                  if (newFolderName.trim() && targetSpace) {
                    createFolder(targetSpace, newFolderName);
                    setNewFolderName('');
                    setShowFolderInput(false);
                  }
                }}
                className="flex gap-2 px-2"
              >
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Folder name"
                  className="w-full rounded-lg border border-[#d5dae0] bg-white px-2 py-1.5 text-xs focus:border-[#20bd57] focus:outline-none"
                  autoFocus
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#20bd57] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#199f47]"
                >
                  Add
                </button>
              </form>
            )}

            <div className="space-y-1">
              {activeSpaceFolders.map((fl) => {
                const count = projects.filter((p) => p.folderId === fl.id).length;
                const active = selectedFolderId === fl.id;
                return (
                  <button
                    key={fl.id}
                    type="button"
                    onClick={() => setSelectedFolderId(active ? null : fl.id)}
                    className={`fc-transition flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#20bd57] ${
                      active ? 'bg-[#e9f9ef] text-[#116431]' : 'text-[#374151] hover:bg-[#f1f3f5]'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <FolderIcon size={16} weight="regular" />
                      <span className="truncate">{fl.name}</span>
                    </span>
                    <span className="fc-mono text-xs text-[#6b7280]">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        <div className="border-t border-[#e2e5e9] p-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJson}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="fc-transition flex w-full items-center justify-center gap-2 rounded-xl border border-[#d5dae0] bg-white px-3 py-2 text-sm font-semibold text-[#111315] hover:bg-[#f6f7f8] active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-[#20bd57]"
          >
            <UploadSimple size={16} weight="bold" />
            Import project JSON
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto px-6 py-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl space-y-8">
          {/* Header Row */}
          <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-[#111315]">
                Design workspace
              </h1>
              <p className="mt-1 text-sm text-[#5f6670]">
                Draw precision 2D floor plans, inspect real time 3D interiors, and export CAD, PDF, or 4K snapshots.
              </p>
            </div>

            <div className="flex w-full items-center gap-3 sm:w-auto">
              <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                <MagnifyingGlass
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search projects"
                  className="w-full rounded-full border border-[#d5dae0] bg-white py-2 pl-9 pr-4 text-sm text-[#111315] placeholder:text-[#8b939e] focus:border-[#20bd57] focus:outline-none focus:ring-2 focus:ring-[#20bd57]/25"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  createProjectFromTemplate(
                    'tpl-blank',
                    selectedSpaceId === 'all' ? undefined : selectedSpaceId,
                    selectedFolderId ?? undefined
                  )
                }
                className="fc-transition flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#20bd57] px-4 py-2 text-sm font-semibold text-white hover:bg-[#199f47] active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-[#20bd57] focus:ring-offset-2"
              >
                <Plus size={16} weight="bold" />
                New floor plan
              </button>
            </div>
          </header>

          {/* Starter Templates */}
          <section aria-labelledby="templates-heading" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 id="templates-heading" className="text-lg font-semibold text-[#111315]">
                Start from a template
              </h2>
              <span className="text-xs text-[#5f6670]">Click any blueprint to open in 2D and 3D</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STARTER_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() =>
                    createProjectFromTemplate(
                      tpl.id,
                      selectedSpaceId === 'all' ? undefined : selectedSpaceId,
                      selectedFolderId ?? undefined
                    )
                  }
                  className="fc-transition group flex flex-col justify-between rounded-2xl border border-[#e2e5e9] bg-white p-4 text-left hover:border-[#20bd57] hover:shadow-sm active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-[#20bd57]"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="rounded-lg bg-[#f1f3f5] px-2 py-1 text-xs font-semibold text-[#374151] group-hover:bg-[#e9f9ef] group-hover:text-[#116431]">
                        {tpl.floorsLabel}
                      </span>
                      <span className="fc-mono text-xs font-medium text-[#5f6670]">
                        {tpl.areaLabel}
                      </span>
                    </div>
                    <div className="text-base font-semibold text-[#111315]">{tpl.name}</div>
                    <p className="text-xs leading-relaxed text-[#5f6670]">{tpl.subtitle}</p>
                  </div>
                  <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-[#20bd57]">
                    <Plus size={14} weight="bold" />
                    Create from template
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Saved Projects Grid */}
          <section aria-labelledby="projects-heading" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 id="projects-heading" className="text-lg font-semibold text-[#111315]">
                Your projects
              </h2>
              <span className="fc-mono text-xs text-[#5f6670]">
                {filteredProjects.length} {filteredProjects.length === 1 ? 'project' : 'projects'}
              </span>
            </div>

            {filteredProjects.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-[#e2e5e9] bg-white px-6 py-16 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1f3f5] text-[#5f6670]">
                  <Cube size={24} weight="regular" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#111315]">No matching projects</h3>
                <p className="mt-1 max-w-sm text-sm text-[#5f6670]">
                  Create a new floor plan from scratch, pick a starter template above, or import a FloorCraft JSON file.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredProjects.map((project) => {
                  const totalArea = projectTotalArea(project);
                  const roomCount = project.floors.reduce((a, f) => a + f.rooms.length, 0);
                  const itemCount = project.floors.reduce((a, f) => a + f.items.length, 0);
                  const space = spaces.find((s) => s.id === project.spaceId);

                  return (
                    <article
                      key={project.id}
                      className="fc-transition group flex flex-col overflow-hidden rounded-2xl border border-[#e2e5e9] bg-white p-2 hover:border-[#b9c2cc] hover:shadow-sm"
                    >
                      <button
                        type="button"
                        onClick={() => openProject(project.id)}
                        className="relative h-44 w-full overflow-hidden rounded-lg border border-[#eceff2] bg-[#f8f9fb] focus:outline-none focus:ring-2 focus:ring-[#20bd57]"
                      >
                        <FloorMiniPreview project={project} className="h-full w-full" />
                        <span className="fc-transition absolute bottom-2 right-2 rounded-full bg-[#111315]/85 px-3 py-1 text-xs font-semibold text-white opacity-0 group-hover:opacity-100">
                          Open studio
                        </span>
                      </button>

                      <div className="flex flex-1 flex-col justify-between px-2 pt-3 pb-1">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            {renamingId === project.id ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  renameProject(project.id, renameDraft);
                                  setRenamingId(null);
                                }}
                                className="flex flex-1 gap-1"
                              >
                                <input
                                  type="text"
                                  value={renameDraft}
                                  onChange={(e) => setRenameDraft(e.target.value)}
                                  className="w-full rounded-lg border border-[#20bd57] px-2 py-0.5 text-sm font-semibold focus:outline-none"
                                  autoFocus
                                  onBlur={() => {
                                    renameProject(project.id, renameDraft);
                                    setRenamingId(null);
                                  }}
                                />
                              </form>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openProject(project.id)}
                                className="truncate text-left text-base font-semibold text-[#111315] hover:text-[#20bd57]"
                              >
                                {project.name}
                              </button>
                            )}

                            {space && (
                              <span className="shrink-0 rounded-full bg-[#f1f3f5] px-2 py-0.5 text-xs font-medium text-[#5f6670]">
                                {space.name}
                              </span>
                            )}
                          </div>

                          <div className="fc-mono mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5f6670]">
                            <span>{formatArea(totalArea, project.units)}</span>
                            <span className="flex items-center gap-1">
                              <Stack size={13} />
                              {project.floors.length} {project.floors.length === 1 ? 'floor' : 'floors'}
                            </span>
                            <span>{roomCount} rooms</span>
                            <span>{itemCount} items</span>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-[#f0f2f5] pt-2">
                          <span className="text-xs text-[#7c848f]">
                            {new Date(project.updatedAt).toLocaleDateString()}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingId(project.id);
                                setRenameDraft(project.name);
                              }}
                              className="fc-transition rounded-lg p-1.5 text-[#5f6670] hover:bg-[#f1f3f5] hover:text-[#111315]"
                              title="Rename project"
                              aria-label={`Rename ${project.name}`}
                            >
                              <PencilSimple size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => duplicateProject(project.id)}
                              className="fc-transition rounded-lg p-1.5 text-[#5f6670] hover:bg-[#f1f3f5] hover:text-[#111315]"
                              title="Duplicate project"
                              aria-label={`Duplicate ${project.name}`}
                            >
                              <Copy size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExportJson(project)}
                              className="fc-transition rounded-lg p-1.5 text-[#5f6670] hover:bg-[#f1f3f5] hover:text-[#111315]"
                              title="Export JSON"
                              aria-label={`Export ${project.name} JSON`}
                            >
                              <DownloadSimple size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteProject(project.id)}
                              className="fc-transition rounded-lg p-1.5 text-[#5f6670] hover:bg-[#fee2e2] hover:text-[#dc2626]"
                              title="Delete project"
                              aria-label={`Delete ${project.name}`}
                            >
                              <Trash size={15} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
