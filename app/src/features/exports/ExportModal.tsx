import React, { useState } from 'react';
import {
  Cube,
  DownloadSimple,
  FileCode,
  FilePdf,
  FileText,
  GitMerge,
  X,
} from '@phosphor-icons/react';
import { buildFloorPlanSvg, exportFloorPlanPdf } from '../../core/exporters/export2d';
import {
  buildFloorPlanDxf,
  exportSceneGltf,
  exportSceneObj,
  triggerDownload,
} from '../../core/exporters/exportCad';
import { useFloorCraftStore } from '../../core/store/useFloorCraftStore';
import { getScene3DBridge } from '../../editor3d/sceneBridge';

export const ExportModal: React.FC = () => {
  const open = useFloorCraftStore((s) => s.showExportModal);
  const project = useFloorCraftStore((s) => s.getActiveProject());
  const floor = useFloorCraftStore((s) => s.getActiveFloor());
  const projects = useFloorCraftStore((s) => s.projects);
  const setModal = useFloorCraftStore((s) => s.setModal);
  const mergeProjectIntoActive = useFloorCraftStore((s) => s.mergeProjectIntoActive);
  const notify = useFloorCraftStore((s) => s.notify);

  const [mergeId, setMergeId] = useState('');

  if (!open || !project || !floor) return null;

  const safeName = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const otherProjects = projects.filter((p) => p.id !== project.id);
  const has3D = Boolean(getScene3DBridge());

  const handleSvg = () => {
    const svg = buildFloorPlanSvg(project, floor);
    triggerDownload(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${safeName}.svg`);
    notify('Exported architectural SVG floor plan', 'success');
  };

  const handlePdf = () => {
    const latestRender = project.snapshots.find((s) => !s.isPanorama360)?.dataUrl;
    exportFloorPlanPdf(project, floor, latestRender);
    notify('Exported dimensioned PDF sheet', 'success');
  };

  const handleDxf = () => {
    const dxf = buildFloorPlanDxf(project, floor);
    triggerDownload(new Blob([dxf], { type: 'application/dxf;charset=utf-8' }), `${safeName}.dxf`);
    notify('Exported AutoCAD DXF drawing', 'success');
  };

  const handleGlb = async (binary: boolean) => {
    if (!has3D) {
      notify('Switch to 3D or Split view first to export the 3D mesh scene.', 'error');
      return;
    }
    const ok = await exportSceneGltf(project.name, binary);
    if (ok) notify(`Exported 3D scene as .${binary ? 'glb' : 'gltf'}`, 'success');
    else notify('3D export failed. Retry from 3D view.', 'error');
  };

  const handleObj = () => {
    if (!has3D) {
      notify('Switch to 3D or Split view first to export the 3D mesh scene.', 'error');
      return;
    }
    if (exportSceneObj(project.name)) notify('Exported 3D scene as .obj', 'success');
  };

  const handleJson = () => {
    triggerDownload(
      new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }),
      `${safeName}.floorcraft.json`
    );
    notify('Exported full FloorCraft JSON backup', 'success');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#e2e5e9] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#eceff2] px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-[#111315]">Export & CAD Tools</h2>
            <p className="text-xs text-[#5f6670]">
              Download architectural drawings, 3D meshes, or merge another project
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModal('export', false)}
            className="rounded-lg p-1.5 text-[#5f6670] hover:bg-[#f1f3f5]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={handlePdf}
              className="fc-transition flex items-start gap-3 rounded-xl border border-[#e2e5e9] bg-white p-3.5 text-left hover:border-[#20bd57]"
            >
              <FilePdf size={22} className="shrink-0 text-[#dc2626]" />
              <div>
                <div className="text-sm font-semibold text-[#111315]">Dimensioned PDF Sheet</div>
                <div className="text-xs text-[#5f6670]">
                  Landscape A4 plan with scale bar, room areas, and latest 3D render
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleSvg}
              className="fc-transition flex items-start gap-3 rounded-xl border border-[#e2e5e9] bg-white p-3.5 text-left hover:border-[#20bd57]"
            >
              <FileText size={22} className="shrink-0 text-[#20bd57]" />
              <div>
                <div className="text-sm font-semibold text-[#111315]">Vector SVG Blueprint</div>
                <div className="text-xs text-[#5f6670]">
                  Clean scalable vector layers for Illustrator, Figma, or print
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleDxf}
              className="fc-transition flex items-start gap-3 rounded-xl border border-[#e2e5e9] bg-white p-3.5 text-left hover:border-[#20bd57]"
            >
              <FileCode size={22} className="shrink-0 text-[#2563eb]" />
              <div>
                <div className="text-sm font-semibold text-[#111315]">AutoCAD DXF Drawing</div>
                <div className="text-xs text-[#5f6670]">
                  Layered WALLS, OPENINGS, FURNITURE, and LABELS in meters
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => void handleGlb(true)}
              className="fc-transition flex items-start gap-3 rounded-xl border border-[#e2e5e9] bg-white p-3.5 text-left hover:border-[#20bd57]"
            >
              <Cube size={22} className="shrink-0 text-[#7c3aed]" />
              <div>
                <div className="text-sm font-semibold text-[#111315]">3D Model (.GLB)</div>
                <div className="text-xs text-[#5f6670]">
                  Full textured 3D scene for Blender, Unity, Unreal, or Vision Pro
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleObj}
              className="fc-transition flex items-start gap-3 rounded-xl border border-[#e2e5e9] bg-white p-3.5 text-left hover:border-[#20bd57]"
            >
              <Cube size={22} className="shrink-0 text-[#ea580c]" />
              <div>
                <div className="text-sm font-semibold text-[#111315]">Wavefront 3D (.OBJ)</div>
                <div className="text-xs text-[#5f6670]">
                  Universal mesh geometry compatible with SketchUp and CAD suites
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleJson}
              className="fc-transition flex items-start gap-3 rounded-xl border border-[#e2e5e9] bg-white p-3.5 text-left hover:border-[#20bd57]"
            >
              <DownloadSimple size={22} className="shrink-0 text-[#111315]" />
              <div>
                <div className="text-sm font-semibold text-[#111315]">FloorCraft Archive (.JSON)</div>
                <div className="text-xs text-[#5f6670]">
                  Complete project backup including all floors, textures, and moodboard
                </div>
              </div>
            </button>
          </div>

          {otherProjects.length > 0 && (
            <div className="rounded-xl border border-[#e2e5e9] bg-[#f8f9fb] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#111315]">
                <GitMerge size={15} className="text-[#20bd57]" />
                Merge Another Project Into This Floor
              </div>
              <div className="flex gap-2">
                <select
                  value={mergeId}
                  onChange={(e) => setMergeId(e.target.value)}
                  className="flex-1 rounded-lg border border-[#d5dae0] bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">Select a saved project...</option>
                  {otherProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!mergeId}
                  onClick={() => {
                    mergeProjectIntoActive(mergeId);
                    setModal('export', false);
                  }}
                  className="rounded-lg bg-[#111315] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
                >
                  Merge plan
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
