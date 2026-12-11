import React, { useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  Cube,
  Image as ImageIcon,
  Keyboard,
  Trash,
  UploadSimple,
  X,
} from '@phosphor-icons/react';
import { uid } from '../../core/geometry/planar';
import { useFloorCraftStore } from '../../core/store/useFloorCraftStore';

export const ImportModelModal: React.FC = () => {
  const open = useFloorCraftStore((s) => s.showImportModelModal);
  const setModal = useFloorCraftStore((s) => s.setModal);
  const addCustomModel = useFloorCraftStore((s) => s.addCustomModel);
  const addCustomModelItem = useFloorCraftStore((s) => s.addCustomModelItem);
  const notify = useFloorCraftStore((s) => s.notify);

  const [name, setName] = useState('');
  const [width, setWidth] = useState(1.2);
  const [depth, setDepth] = useState(0.8);
  const [height, setHeight] = useState(0.9);
  const [price, setPrice] = useState(350);
  const [format, setFormat] = useState<'glb' | 'gltf' | 'obj'>('glb');
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      notify('Upload failed. Keep 3D model files under 20 MB.', 'error');
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'glb' && ext !== 'gltf' && ext !== 'obj') {
      notify('Unsupported format. Choose a .glb, .gltf, or .obj file.', 'error');
      return;
    }
    setFormat(ext);
    setName(file.name.replace(/\.[^.]+$/, ''));
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dataUrl || !name.trim()) return;
    const id = uid('mdl');
    addCustomModel({
      id,
      name: name.trim(),
      format,
      dataUrl,
      width,
      depth,
      height,
      price,
      createdAt: new Date().toISOString(),
    });
    addCustomModelItem(id, 0, 0);
    setModal('importModel', false);
    setDataUrl(null);
    setName('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[#e2e5e9] bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#eceff2] px-5 py-4">
          <div className="flex items-center gap-2">
            <Cube size={18} className="text-[#20bd57]" />
            <h2 className="text-base font-bold text-[#111315]">Import Custom 3D Model</h2>
          </div>
          <button
            type="button"
            onClick={() => setModal('importModel', false)}
            className="rounded-lg p-1 text-[#5f6670] hover:bg-[#f1f3f5]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <input
            ref={fileRef}
            type="file"
            accept=".glb,.gltf,.obj"
            onChange={handleFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#b9c2cc] bg-[#f8f9fb] py-6 text-xs text-[#4b5563] hover:border-[#20bd57]"
          >
            <UploadSimple size={20} className="text-[#20bd57]" />
            <span className="font-semibold text-[#111315]">
              {dataUrl ? `Loaded ${name}.${format}` : 'Choose .GLB, .GLTF, or .OBJ file'}
            </span>
            <span>Auto scaled to your target real world dimensions</span>
          </button>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#4b5563]">Model display name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Custom Lounge Chair"
              className="w-full rounded-lg border border-[#d5dae0] px-3 py-1.5 text-xs focus:border-[#20bd57] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-xs text-[#5f6670]">Width (m)</span>
              <input
                type="number"
                step={0.05}
                min={0.1}
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
                className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-[#5f6670]">Depth (m)</span>
              <input
                type="number"
                step={0.05}
                min={0.1}
                value={depth}
                onChange={(e) => setDepth(Number(e.target.value))}
                className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-[#5f6670]">Height (m)</span>
              <input
                type="number"
                step={0.05}
                min={0.1}
                value={height}
                onChange={(e) => setHeight(Number(e.target.value))}
                className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-[#5f6670]">Estimated price (USD)</span>
            <input
              type="number"
              step={10}
              min={0}
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2.5 py-1.5 text-xs"
            />
          </label>

          <button
            type="submit"
            disabled={!dataUrl || !name.trim()}
            className="w-full rounded-xl bg-[#20bd57] py-2 text-xs font-semibold text-white hover:bg-[#199f47] disabled:opacity-45"
          >
            Import & place in floor plan
          </button>
        </div>
      </form>
    </div>
  );
};

export const BlueprintUnderlayModal: React.FC = () => {
  const open = useFloorCraftStore((s) => s.showUnderlayModal);
  const floor = useFloorCraftStore((s) => s.getActiveFloor());
  const setModal = useFloorCraftStore((s) => s.setModal);
  const setUnderlay = useFloorCraftStore((s) => s.setUnderlay);
  const notify = useFloorCraftStore((s) => s.notify);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open || !floor) return null;
  const u = floor.underlay;

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      notify('Blueprint image is over 10 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.src = reader.result;
      img.onload = () => {
        const aspect = img.width / Math.max(1, img.height);
        setUnderlay({
          dataUrl: reader.result as string,
          fileName: file.name,
          widthMeters: 12,
          heightMeters: Number((12 / aspect).toFixed(2)),
          offsetX: 0,
          offsetY: 0,
          opacity: 0.45,
          rotation: 0,
          locked: false,
          visible: true,
        });
        notify('Blueprint underlay loaded onto 2D canvas', 'success');
      };
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#e2e5e9] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#eceff2] px-5 py-4">
          <div className="flex items-center gap-2">
            <ImageIcon size={18} className="text-[#20bd57]" />
            <h2 className="text-base font-bold text-[#111315]">Blueprint Underlay Trace</h2>
          </div>
          <button
            type="button"
            onClick={() => setModal('underlay', false)}
            className="rounded-lg p-1 text-[#5f6670] hover:bg-[#f1f3f5]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#b9c2cc] bg-[#f8f9fb] py-4 text-xs font-semibold text-[#111315] hover:border-[#20bd57]"
          >
            <UploadSimple size={16} className="text-[#20bd57]" />
            {u ? `Replace ${u.fileName}` : 'Upload 2D floor plan image (PNG / JPG)'}
          </button>

          {u && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-xs text-[#5f6670]">Width scale (m)</span>
                  <input
                    type="number"
                    step={0.5}
                    min={1}
                    value={u.widthMeters}
                    onChange={(e) => {
                      const ratio = u.heightMeters / Math.max(0.1, u.widthMeters);
                      const nw = Math.max(1, Number(e.target.value));
                      setUnderlay({ ...u, widthMeters: nw, heightMeters: Number((nw * ratio).toFixed(2)) });
                    }}
                    className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-[#5f6670]">Rotation (deg)</span>
                  <input
                    type="number"
                    step={5}
                    value={u.rotation}
                    onChange={(e) => setUnderlay({ ...u, rotation: Number(e.target.value) })}
                    className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-[#5f6670]">Offset X (m)</span>
                  <input
                    type="number"
                    step={0.25}
                    value={u.offsetX}
                    onChange={(e) => setUnderlay({ ...u, offsetX: Number(e.target.value) })}
                    className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-[#5f6670]">Offset Y (m)</span>
                  <input
                    type="number"
                    step={0.25}
                    value={u.offsetY}
                    onChange={(e) => setUnderlay({ ...u, offsetY: Number(e.target.value) })}
                    className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#4b5563]">Opacity</span>
                  <span className="fc-mono">{Math.round(u.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={u.opacity}
                  onChange={(e) => setUnderlay({ ...u, opacity: Number(e.target.value) })}
                  className="w-full accent-[#20bd57]"
                />
              </label>

              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 text-xs text-[#374151]">
                  <input
                    type="checkbox"
                    checked={u.visible}
                    onChange={(e) => setUnderlay({ ...u, visible: e.target.checked })}
                    className="accent-[#20bd57]"
                  />
                  Visible on canvas
                </label>
                <button
                  type="button"
                  onClick={() => setUnderlay(undefined)}
                  className="flex items-center gap-1 text-xs font-semibold text-[#dc2626]"
                >
                  <Trash size={14} /> Remove underlay
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const TrashDrawerModal: React.FC = () => {
  const open = useFloorCraftStore((s) => s.showTrashDrawer);
  const deletedRecords = useFloorCraftStore((s) => s.deletedRecords);
  const setModal = useFloorCraftStore((s) => s.setModal);
  const restoreDeletedRecord = useFloorCraftStore((s) => s.restoreDeletedRecord);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#e2e5e9] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#eceff2] px-5 py-4">
          <div className="flex items-center gap-2">
            <ArrowCounterClockwise size={18} className="text-[#20bd57]" />
            <h2 className="text-base font-bold text-[#111315]">Recently Deleted Objects</h2>
          </div>
          <button
            type="button"
            onClick={() => setModal('trash', false)}
            className="rounded-lg p-1 text-[#5f6670] hover:bg-[#f1f3f5]"
          >
            <X size={16} />
          </button>
        </div>
        <div className="max-h-96 overflow-y-auto p-4 space-y-2">
          {deletedRecords.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#5f6670]">
              No deleted items in this session.
            </p>
          ) : (
            deletedRecords.map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between rounded-xl border border-[#e2e5e9] bg-[#f8f9fb] px-3 py-2.5"
              >
                <div>
                  <div className="text-xs font-semibold text-[#111315]">{rec.label}</div>
                  <div className="text-[11px] capitalize text-[#6b7280]">
                    {rec.kind} · {new Date(rec.deletedAt).toLocaleTimeString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => restoreDeletedRecord(rec.id)}
                  className="rounded-lg bg-[#20bd57] px-3 py-1 text-xs font-semibold text-white hover:bg-[#199f47]"
                >
                  Restore
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const ShortcutsModal: React.FC = () => {
  const open = useFloorCraftStore((s) => s.showShortcutsModal);
  const setModal = useFloorCraftStore((s) => s.setModal);
  if (!open) return null;

  const rows: Array<[string, string]> = [
    ['V', 'Select & Move tool'],
    ['H / Space + Drag', 'Pan 2D canvas'],
    ['W', 'Draw straight walls'],
    ['C', 'Draw curved wall'],
    ['R', 'Stamp room shape'],
    ['S', 'Split wall / add corner'],
    ['D / N', 'Place door / window on wall'],
    ['M', 'Ruler measurement tool'],
    ['I', 'Texture eyedropper'],
    ['1 / 2 / 3 / 4', 'Switch 2D / 3D / Split / Moodboard'],
    ['Ctrl + Z / Ctrl + Y', 'Undo / Redo'],
    ['Ctrl + D', 'Duplicate selected items'],
    ['Ctrl + G', 'Group selected items'],
    ['Delete / Backspace', 'Delete selection'],
    ['W A S D / Arrows', 'Walk around in 360° 3D Walkthrough'],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#e2e5e9] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#eceff2] px-5 py-4">
          <div className="flex items-center gap-2">
            <Keyboard size={18} className="text-[#20bd57]" />
            <h2 className="text-base font-bold text-[#111315]">Keyboard Shortcuts</h2>
          </div>
          <button
            type="button"
            onClick={() => setModal('shortcuts', false)}
            className="rounded-lg p-1 text-[#5f6670] hover:bg-[#f1f3f5]"
          >
            <X size={16} />
          </button>
        </div>
        <div className="divide-y divide-[#f1f3f5] px-5 py-2">
          {rows.map(([k, desc]) => (
            <div key={k} className="flex items-center justify-between py-2 text-xs">
              <span className="text-[#374151]">{desc}</span>
              <kbd className="fc-mono rounded-md border border-[#d5dae0] bg-[#f8f9fb] px-2 py-0.5 text-[11px] font-semibold text-[#111315]">
                {k}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
