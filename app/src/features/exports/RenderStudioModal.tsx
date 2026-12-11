import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Cube,
  DownloadSimple,
  GlobeHemisphereWest,
  PushPin,
  Trash,
  X,
} from '@phosphor-icons/react';
import {
  captureEquirectangular360,
  captureHighResSnapshot,
} from '../../core/exporters/panorama360';
import { useFloorCraftStore } from '../../core/store/useFloorCraftStore';
import { getScene3DBridge } from '../../editor3d/sceneBridge';

const PanoramaViewerCanvas: React.FC<{ dataUrl: string }> = ({ dataUrl }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const yawRef = useRef(0);
  const pitchRef = useRef(0);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const img = new Image();
    img.src = dataUrl;
    img.onload = () => {
      imgRef.current = img;
    };
  }, [dataUrl]);

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      const img = imgRef.current;
      if (canvas && img) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          // Equirectangular cylindrical pan slice preview
          const sliceW = img.width * 0.34;
          const sliceH = img.height * 0.68;
          const normYaw = ((yawRef.current % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          const sx = (normYaw / (Math.PI * 2)) * img.width;
          const sy = Math.max(
            0,
            Math.min(img.height - sliceH, (0.5 + pitchRef.current * 0.32) * img.height - sliceH * 0.5)
          );

          ctx.clearRect(0, 0, w, h);
          if (sx + sliceW <= img.width) {
            ctx.drawImage(img, sx, sy, sliceW, sliceH, 0, 0, w, h);
          } else {
            const firstW = img.width - sx;
            const secondW = sliceW - firstW;
            const firstDest = (firstW / sliceW) * w;
            ctx.drawImage(img, sx, sy, firstW, sliceH, 0, 0, firstDest, h);
            ctx.drawImage(img, 0, sy, secondW, sliceH, firstDest, 0, w - firstDest, h);
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="relative overflow-hidden rounded-xl border border-[#e2e5e9] bg-[#111315]">
      <canvas
        ref={canvasRef}
        width={960}
        height={480}
        onPointerDown={(e) => {
          dragRef.current = { active: true, x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.x;
          const dy = e.clientY - dragRef.current.y;
          dragRef.current = { active: true, x: e.clientX, y: e.clientY };
          yawRef.current -= dx * 0.008;
          pitchRef.current = Math.max(-0.85, Math.min(0.85, pitchRef.current + dy * 0.005));
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerLeave={() => {
          dragRef.current.active = false;
        }}
        className="h-72 w-full cursor-grab object-cover active:cursor-grabbing"
      />
      <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/75 px-3 py-1 text-xs font-medium text-white">
        Drag to look 360° around this panorama
      </span>
    </div>
  );
};

export const RenderStudioModal: React.FC = () => {
  const open = useFloorCraftStore((s) => s.showRenderModal);
  const project = useFloorCraftStore((s) => s.getActiveProject());
  const floor = useFloorCraftStore((s) => s.getActiveFloor());
  const setModal = useFloorCraftStore((s) => s.setModal);
  const setViewMode = useFloorCraftStore((s) => s.setViewMode);
  const addSnapshot = useFloorCraftStore((s) => s.addSnapshot);
  const deleteSnapshot = useFloorCraftStore((s) => s.deleteSnapshot);
  const addMoodboardCard = useFloorCraftStore((s) => s.addMoodboardCard);
  const notify = useFloorCraftStore((s) => s.notify);

  const [resolution, setResolution] = useState<'hd' | '2k' | '4k'>('hd');
  const [watermark, setWatermark] = useState(false);
  const [busy, setBusy] = useState(false);
  const [activePanoUrl, setActivePanoUrl] = useState<string | null>(null);

  if (!open || !project || !floor) return null;

  const has3D = Boolean(getScene3DBridge());

  const resMap = {
    hd: { w: 1920, h: 1080, label: 'HD 1920×1080' },
    '2k': { w: 2560, h: 1440, label: '2K 2560×1440' },
    '4k': { w: 3840, h: 2160, label: '4K 3840×2160' },
  };

  const handleCaptureSnapshot = () => {
    const spec = resMap[resolution];
    setBusy(true);
    setTimeout(() => {
      try {
        const dataUrl = captureHighResSnapshot(spec.w, spec.h, watermark, 'FloorCraft Studio');
        if (!dataUrl) {
          notify('Switch to 3D or Split view before capturing a render.', 'error');
          return;
        }
        addSnapshot({
          name: `${spec.label} Render`,
          dataUrl,
          width: spec.w,
          height: spec.h,
        });
      } finally {
        setBusy(false);
      }
    }, 50);
  };

  const handleCapturePanorama = () => {
    setBusy(true);
    setTimeout(() => {
      try {
        const room = floor.rooms[0];
        const eye = {
          x: room ? room.centroid.x : 0,
          y: floor.elevationY + 1.65,
          z: room ? room.centroid.y : 0,
        };
        const dataUrl = captureEquirectangular360(eye, 2048, 1024);
        if (!dataUrl) {
          notify('Switch to 3D or Split view before capturing a 360° panorama.', 'error');
          return;
        }
        addSnapshot({
          name: `360° Panorama (${floor.name})`,
          dataUrl,
          width: 2048,
          height: 1024,
          isPanorama360: true,
        });
        setActivePanoUrl(dataUrl);
      } finally {
        setBusy(false);
      }
    }, 60);
  };

  const downloadImg = (dataUrl: string, name: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.png`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#e2e5e9] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#eceff2] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111315] text-[#25e459]">
              <Camera size={20} weight="bold" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#111315]">Render & 360° Panorama Studio</h2>
              <p className="text-xs text-[#5f6670]">
                Capture HD, 2K, or 4K snapshots and true 2:1 equirectangular 360° panoramas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModal('render', false)}
            className="rounded-lg p-1.5 text-[#5f6670] hover:bg-[#f1f3f5]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {!has3D ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#e2e5e9] bg-[#f8f9fb] p-8 text-center">
              <Cube size={32} className="text-[#5f6670]" />
              <h3 className="mt-3 text-base font-semibold text-[#111315]">
                3D viewport is currently closed
              </h3>
              <p className="mt-1 max-w-md text-xs text-[#5f6670]">
                Open the 3D or Split viewport first to aim your camera, set lighting, and capture HD/4K renders or 360° panoramas.
              </p>
              <button
                type="button"
                onClick={() => {
                  setViewMode('3d');
                  setModal('render', false);
                }}
                className="mt-4 rounded-full bg-[#20bd57] px-5 py-2 text-xs font-semibold text-white hover:bg-[#199f47]"
              >
                Switch to 3D view
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Still Render Card */}
              <div className="rounded-2xl border border-[#e2e5e9] bg-[#f8f9fb] p-4 space-y-3">
                <div className="text-sm font-bold text-[#111315]">High Resolution Snapshot</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['hd', '2k', '4k'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setResolution(r)}
                      className={`rounded-xl border py-2 text-xs font-semibold ${
                        resolution === r
                          ? 'border-[#20bd57] bg-[#e9f9ef] text-[#116431]'
                          : 'border-[#e2e5e9] bg-white text-[#374151]'
                      }`}
                    >
                      {r.toUpperCase()}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs text-[#374151]">
                  <input
                    type="checkbox"
                    checked={watermark}
                    onChange={(e) => setWatermark(e.target.checked)}
                    className="accent-[#20bd57]"
                  />
                  Include FloorCraft Studio badge
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCaptureSnapshot}
                  className="fc-transition flex w-full items-center justify-center gap-2 rounded-xl bg-[#111315] py-2.5 text-xs font-semibold text-white hover:bg-[#262b31] disabled:opacity-50"
                >
                  <Camera size={15} weight="bold" />
                  {busy ? 'Rendering...' : `Capture ${resMap[resolution].label}`}
                </button>
              </div>

              {/* 360 Panorama Card */}
              <div className="rounded-2xl border border-[#e2e5e9] bg-[#f8f9fb] p-4 space-y-3">
                <div className="text-sm font-bold text-[#111315]">360° Equirectangular Panorama</div>
                <p className="text-xs leading-relaxed text-[#5f6670]">
                  Renders a 6 face CubeCamera from eye height inside your primary room and projects a 2048×1024 spherical panorama compatible with VR headsets and web viewers.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCapturePanorama}
                  className="fc-transition flex w-full items-center justify-center gap-2 rounded-xl bg-[#20bd57] py-2.5 text-xs font-semibold text-white hover:bg-[#199f47] disabled:opacity-50"
                >
                  <GlobeHemisphereWest size={16} weight="bold" />
                  {busy ? 'Capturing 360°...' : 'Capture 360° Panorama'}
                </button>
              </div>
            </div>
          )}

          {/* Interactive 360 Viewer */}
          {activePanoUrl && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111315]">Interactive 360° Preview</h3>
                <button
                  type="button"
                  onClick={() => setActivePanoUrl(null)}
                  className="text-xs font-semibold text-[#5f6670] hover:text-[#111315]"
                >
                  Close preview
                </button>
              </div>
              <PanoramaViewerCanvas dataUrl={activePanoUrl} />
            </div>
          )}

          {/* Render Gallery */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#111315]">
              Project Render Gallery ({project.snapshots.length})
            </h3>
            {project.snapshots.length === 0 ? (
              <div className="rounded-xl border border-[#e2e5e9] bg-[#f8f9fb] p-6 text-center text-xs text-[#5f6670]">
                No saved renders yet. Capture an HD/4K snapshot or 360° panorama above.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {project.snapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="overflow-hidden rounded-xl border border-[#e2e5e9] bg-white p-2"
                  >
                    <img
                      src={snap.dataUrl}
                      alt={snap.name}
                      onClick={() => snap.isPanorama360 && setActivePanoUrl(snap.dataUrl)}
                      className={`h-32 w-full rounded-lg object-cover ${
                        snap.isPanorama360 ? 'cursor-pointer' : ''
                      }`}
                    />
                    <div className="mt-2 flex items-center justify-between gap-2 px-1">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[#111315]">
                          {snap.name}
                        </div>
                        <div className="fc-mono text-[10px] text-[#6b7280]">
                          {snap.width}×{snap.height}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {snap.isPanorama360 && (
                          <button
                            type="button"
                            onClick={() => setActivePanoUrl(snap.dataUrl)}
                            className="rounded-lg bg-[#e9f9ef] px-2 py-1 text-[10px] font-semibold text-[#116431]"
                          >
                            View 360°
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            addMoodboardCard({
                              kind: 'snapshot',
                              title: snap.name,
                              imageUrl: snap.dataUrl,
                              x: 80,
                              y: 80,
                              width: 300,
                              height: 200,
                            });
                            notify('Pinned render to Moodboard', 'success');
                          }}
                          className="rounded-lg p-1 text-[#5f6670] hover:bg-[#f1f3f5]"
                          title="Pin to Moodboard"
                        >
                          <PushPin size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadImg(snap.dataUrl, snap.name)}
                          className="rounded-lg p-1 text-[#5f6670] hover:bg-[#f1f3f5]"
                          title="Download PNG"
                        >
                          <DownloadSimple size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSnapshot(snap.id)}
                          className="rounded-lg p-1 text-[#dc2626] hover:bg-[#fee2e2]"
                          title="Delete snapshot"
                        >
                          <Trash size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
