import React, { useEffect, useRef, useState } from 'react';
import {
  ChatCircleText,
  MagicWand,
  PaperPlaneRight,
  Scan,
  Sparkle,
  UploadSimple,
  X,
} from '@phosphor-icons/react';
import { interpretCopilotPrompt } from '../../core/ai/copilotEngine';
import {
  generateSampleBlueprintDataUrl,
  vectorizeImageData,
  type VectorizeResult,
} from '../../core/ai/floorPlanVectorizer';
import {
  DESIGN_STYLES,
  generateSmartRoomLayout,
  type DesignStyleId,
} from '../../core/ai/smartFurnish';
import { pointInPolygon } from '../../core/geometry/planar';
import { formatArea } from '../../core/geometry/units';
import { useFloorCraftStore } from '../../core/store/useFloorCraftStore';
import type { RoomType } from '../../core/schema/types';

type AiTab = 'vectorizer' | 'furnish' | 'copilot';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

export const AiStudioModal: React.FC = () => {
  const open = useFloorCraftStore((s) => s.showAiModal);
  const project = useFloorCraftStore((s) => s.getActiveProject());
  const floor = useFloorCraftStore((s) => s.getActiveFloor());

  const {
    setModal,
    applyVectorizedWalls,
    applySmartFurnishToRoom,
    updateRoom,
    applyMaterialToAllWalls,
    addCatalogItem,
    stampRoom,
    updateEnvironment,
    setUnits,
    updateFloor,
    rotateActiveFloor,
    setViewMode,
    notify,
  } = useFloorCraftStore();

  const [tab, setTab] = useState<AiTab>('vectorizer');

  // Vectorizer state
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [threshold, setThreshold] = useState(145);
  const [targetWidthM, setTargetWidthM] = useState(11);
  const [replaceCurrent, setReplaceCurrent] = useState(true);
  const [vecResult, setVecResult] = useState<VectorizeResult | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Smart Furnish state
  const [selectedRoomId, setSelectedRoomId] = useState<string>('all');
  const [roomFn, setRoomFn] = useState<RoomType>('living');
  const [styleId, setStyleId] = useState<DesignStyleId>('boutique');
  const [replaceItems, setReplaceItems] = useState(true);

  // Copilot state
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'I can furnish rooms, swap flooring or wall materials, stamp new rooms, place catalog furniture, adjust lighting, or analyze your layout. What would you like to change?',
    },
  ]);

  // Run live CV vectorization whenever image, threshold, or scale changes
  useEffect(() => {
    if (!imgUrl || !open) return;
    const img = new Image();
    img.src = imgUrl;
    img.onload = () => {
      const maxDim = 480;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(60, Math.round(img.width * scale));
      const h = Math.max(60, Math.round(img.height * scale));
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d')!;
      octx.drawImage(img, 0, 0, w, h);
      const data = octx.getImageData(0, 0, w, h);
      const res = vectorizeImageData(data.data, w, h, {
        luminanceThreshold: threshold,
        targetWidthMeters: targetWidthM,
      });
      setVecResult(res);

      // Draw visual overlay onto preview canvas
      const pc = previewCanvasRef.current;
      if (pc) {
        pc.width = w;
        pc.height = h;
        const pctx = pc.getContext('2d')!;
        pctx.clearRect(0, 0, w, h);
        pctx.globalAlpha = 0.62;
        pctx.drawImage(img, 0, 0, w, h);
        pctx.globalAlpha = 1;

        const cxPx = (res.pixelBounds.minX + res.pixelBounds.maxX) * 0.5;
        const cyPx = (res.pixelBounds.minY + res.pixelBounds.maxY) * 0.5;
        pctx.strokeStyle = '#16a34a';
        pctx.lineCap = 'round';
        for (const wall of res.walls) {
          pctx.lineWidth = Math.max(3, wall.thickness * res.pixelsPerMeter);
          pctx.beginPath();
          pctx.moveTo(wall.start.x * res.pixelsPerMeter + cxPx, wall.start.y * res.pixelsPerMeter + cyPx);
          pctx.lineTo(wall.end.x * res.pixelsPerMeter + cxPx, wall.end.y * res.pixelsPerMeter + cyPx);
          pctx.stroke();
        }
      }
    };
  }, [imgUrl, threshold, targetWidthM, open]);

  if (!open || !project || !floor) return null;

  const handleUploadBlueprint = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      notify('Upload failed. Keep floor plan images under 12 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImgUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCommitVectorized = () => {
    if (!vecResult || vecResult.walls.length === 0) {
      notify('No walls detected. Adjust the ink threshold slider or try a cleaner blueprint.', 'error');
      return;
    }
    applyVectorizedWalls(vecResult.walls, replaceCurrent, imgUrl ?? undefined, targetWidthM);
    setModal('ai', false);
    setViewMode('split');
  };

  const handleApplyFurnish = () => {
    if (floor.rooms.length === 0) {
      notify('Draw or stamp at least one enclosed room before running Smart Auto Furnish.', 'error');
      return;
    }
    const targets =
      selectedRoomId === 'all'
        ? floor.rooms
        : floor.rooms.filter((r) => r.id === selectedRoomId);
    for (const r of targets) {
      const fn = selectedRoomId === 'all' ? (r.roomType === 'other' ? 'living' : r.roomType) : roomFn;
      const plan = generateSmartRoomLayout(r, fn, styleId);
      applySmartFurnishToRoom(r.id, plan.items, plan.floorMaterial, replaceItems);
    }
    notify(`Furnished ${targets.length} ${targets.length === 1 ? 'room' : 'rooms'} in ${styleId} style`, 'success');
    setModal('ai', false);
  };

  const handleSendCopilot = (rawPrompt?: string) => {
    const text = (rawPrompt ?? chatInput).trim();
    if (!text) return;
    setChatInput('');
    const reply = interpretCopilotPrompt(text, project, floor);

    for (const act of reply.actions) {
      switch (act.type) {
        case 'furnish-room': {
          const r = floor.rooms.find((x) => x.id === act.roomId);
          if (r) {
            const plan = generateSmartRoomLayout(r, act.roomFunction, act.styleId);
            applySmartFurnishToRoom(r.id, plan.items, plan.floorMaterial, true);
          }
          break;
        }
        case 'set-room-floor':
          updateRoom(act.roomId, { floorMaterial: { materialId: act.materialId } });
          break;
        case 'set-all-walls':
          applyMaterialToAllWalls({ materialId: act.materialId });
          break;
        case 'add-items':
          for (const it of act.items) addCatalogItem(it.catalogId, it.x, it.y);
          break;
        case 'stamp-room':
          stampRoom(act.preset, act.cx, act.cy, act.width, act.depth);
          break;
        case 'set-environment':
          updateEnvironment(act.patch);
          break;
        case 'set-units':
          setUnits(act.units);
          break;
        case 'toggle-roof':
          updateFloor(floor.id, { showRoof: act.show, ...(act.style ? { roofStyle: act.style } : {}) });
          break;
        case 'rotate-floor':
          rotateActiveFloor(act.angleDeg);
          break;
        case 'open-budget':
          setModal('ai', false);
          setModal('budget', true);
          break;
        default:
          break;
      }
    }

    setMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'user', text },
      { id: `a_${Date.now() + 1}`, role: 'assistant', text: reply.message },
    ]);
  };

  void pointInPolygon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#e2e5e9] bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#eceff2] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111315] text-[#25e459]">
              <Sparkle size={20} weight="fill" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#111315]">AI Floor Plan & Design Studio</h2>
              <p className="text-xs text-[#5f6670]">
                Vectorize blueprint images to 3D, auto furnish rooms, or edit with the Design Copilot
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModal('ai', false)}
            className="rounded-lg p-1.5 text-[#5f6670] hover:bg-[#f1f3f5]"
          >
            <X size={18} />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-2 border-b border-[#eceff2] bg-[#f8f9fb] px-6 py-2.5">
          {(
            [
              { id: 'vectorizer', label: 'Image to 2D/3D Vectorizer', icon: <Scan size={15} /> },
              { id: 'furnish', label: 'Smart Room Auto Furnish', icon: <MagicWand size={15} /> },
              { id: 'copilot', label: 'AI Design Copilot', icon: <ChatCircleText size={15} /> },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`fc-transition flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                tab === t.id
                  ? 'bg-[#111315] text-white'
                  : 'text-[#4b5563] hover:bg-[#eceff2] hover:text-[#111315]'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {/* TAB 1: CV BLUEPRINT VECTORIZER */}
          {tab === 'vectorizer' && (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-5">
              <div className="md:col-span-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#374151]">
                    Detected Walls Overlay Preview
                  </span>
                  {vecResult && (
                    <span className="fc-mono rounded-full bg-[#e9f9ef] px-2.5 py-0.5 text-xs font-semibold text-[#116431]">
                      {vecResult.walls.length} walls detected
                    </span>
                  )}
                </div>
                <div className="flex h-72 items-center justify-center overflow-hidden rounded-xl border border-[#e2e5e9] bg-[#f8f9fb]">
                  {imgUrl ? (
                    <canvas
                      ref={previewCanvasRef}
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <div className="p-6 text-center space-y-3">
                      <Scan size={32} className="mx-auto text-[#9ca3af]" />
                      <p className="text-xs text-[#5f6670]">
                        Upload a clean black and white architectural floor plan image, or load a built in test blueprint to see wall extraction live.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setImgUrl(generateSampleBlueprintDataUrl('2br'))}
                          className="rounded-lg border border-[#d5dae0] bg-white px-3 py-1.5 text-xs font-semibold text-[#111315] hover:border-[#20bd57]"
                        >
                          Load sample 2BR blueprint
                        </button>
                        <button
                          type="button"
                          onClick={() => setImgUrl(generateSampleBlueprintDataUrl('l-loft'))}
                          className="rounded-lg border border-[#d5dae0] bg-white px-3 py-1.5 text-xs font-semibold text-[#111315] hover:border-[#20bd57]"
                        >
                          Load sample L shaped loft
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="md:col-span-2 flex flex-col justify-between space-y-4">
                <div className="space-y-4">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleUploadBlueprint}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#b9c2cc] bg-[#f8f9fb] py-3 text-xs font-semibold text-[#111315] hover:border-[#20bd57]"
                  >
                    <UploadSimple size={15} className="text-[#20bd57]" />
                    Upload floor plan image (PNG / JPG)
                  </button>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[#4b5563]">Wall ink threshold</span>
                      <span className="fc-mono text-[#111315]">{threshold}</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={220}
                      value={threshold}
                      onChange={(e) => setThreshold(Number(e.target.value))}
                      className="w-full accent-[#20bd57]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#4b5563]">
                      Calibrated total width (meters)
                    </span>
                    <input
                      type="number"
                      min={3}
                      max={40}
                      step={0.5}
                      value={targetWidthM}
                      onChange={(e) => setTargetWidthM(Math.max(3, Number(e.target.value)))}
                      className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2.5 py-1.5 text-xs"
                    />
                  </label>

                  <label className="flex items-center gap-2 text-xs text-[#374151]">
                    <input
                      type="checkbox"
                      checked={replaceCurrent}
                      onChange={(e) => setReplaceCurrent(e.target.checked)}
                      className="accent-[#20bd57]"
                    />
                    Replace walls on current floor (unchecked adds a new floor)
                  </label>
                </div>

                <button
                  type="button"
                  disabled={!vecResult || vecResult.walls.length === 0}
                  onClick={handleCommitVectorized}
                  className="fc-transition w-full rounded-full bg-[#20bd57] py-2.5 text-xs font-semibold text-white hover:bg-[#199f47] disabled:opacity-45"
                >
                  Convert to editable 2D & 3D floor plan
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: SMART AUTO FURNISH */}
          {tab === 'furnish' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-[#374151]">Target room</span>
                  <select
                    value={selectedRoomId}
                    onChange={(e) => setSelectedRoomId(e.target.value)}
                    className="w-full rounded-xl border border-[#d5dae0] px-3 py-2 text-xs"
                  >
                    <option value="all">All rooms on {floor.name} ({floor.rooms.length})</option>
                    {floor.rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({formatArea(r.area, project.units)})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-[#374151]">
                    Room function {selectedRoomId === 'all' && '(uses each room type)'}
                  </span>
                  <select
                    disabled={selectedRoomId === 'all'}
                    value={roomFn}
                    onChange={(e) => setRoomFn(e.target.value as RoomType)}
                    className="w-full rounded-xl border border-[#d5dae0] px-3 py-2 text-xs disabled:opacity-50"
                  >
                    <option value="living">Living Lounge</option>
                    <option value="bedroom">Bedroom Suite</option>
                    <option value="kitchen">Kitchen & Island</option>
                    <option value="bathroom">Spa Bathroom</option>
                    <option value="dining">Dining Room</option>
                    <option value="office">Home Office</option>
                  </select>
                </label>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-[#374151]">Select interior palette</span>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {DESIGN_STYLES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStyleId(st.id)}
                      className={`fc-transition flex flex-col gap-2 rounded-2xl border p-3.5 text-left ${
                        styleId === st.id
                          ? 'border-[#20bd57] bg-[#e9f9ef]'
                          : 'border-[#e2e5e9] bg-white hover:border-[#b9c2cc]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-[#111315]">{st.name}</span>
                        <div className="flex items-center gap-1">
                          {[st.sofaColor, st.woodColor, st.rugColor, st.metalColor].map((c, i) => (
                            <span
                              key={i}
                              className="h-4 w-4 rounded-full border border-black/15"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="text-xs text-[#5f6670]">{st.tagline}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eceff2] pt-4">
                <label className="flex items-center gap-2 text-xs text-[#374151]">
                  <input
                    type="checkbox"
                    checked={replaceItems}
                    onChange={(e) => setReplaceItems(e.target.checked)}
                    className="accent-[#20bd57]"
                  />
                  Replace existing furniture inside target room(s)
                </label>
                <button
                  type="button"
                  onClick={handleApplyFurnish}
                  className="fc-transition flex items-center gap-2 rounded-full bg-[#20bd57] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#199f47]"
                >
                  <MagicWand size={15} weight="bold" />
                  Apply Smart Furnish (Undoable)
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: AI DESIGN COPILOT */}
          {tab === 'copilot' && (
            <div className="flex h-[420px] flex-col">
              <div className="mb-3 flex flex-wrap gap-1.5">
                {[
                  'Analyze my floor plan',
                  'Furnish all rooms in Warm Midcentury style',
                  'Change Bathroom floor to Carrara marble',
                  'Add a 4x3.5m office room',
                  'Switch to golden hour and turn lamps on',
                  'Show gabled roof',
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleSendCopilot(chip)}
                    className="rounded-full border border-[#e2e5e9] bg-[#f8f9fb] px-2.5 py-1 text-[11px] font-medium text-[#374151] hover:border-[#20bd57] hover:bg-white"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto rounded-xl border border-[#e2e5e9] bg-[#f8f9fb] p-4">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-[#111315] text-white'
                          : 'border border-[#e2e5e9] bg-white text-[#111315]'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendCopilot();
                }}
                className="mt-3 flex gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Describe a layout change, room style, material, or lighting mood..."
                  className="flex-1 rounded-full border border-[#d5dae0] bg-white px-4 py-2 text-xs text-[#111315] focus:border-[#20bd57] focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-full bg-[#20bd57] px-4 py-2 text-xs font-semibold text-white hover:bg-[#199f47]"
                >
                  <PaperPlaneRight size={14} weight="bold" />
                  Run
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
