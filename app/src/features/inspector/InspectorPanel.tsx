import React from 'react';
import {
  ArrowClockwise,
  Copy,
  Eye,
  EyeSlash,
  House,
  Lock,
  LockOpen,
  PushPin,
  Scissors,
  Stack,
  Trash,
  UsersThree,
} from '@phosphor-icons/react';
import { BUILTIN_MATERIALS } from '../../catalog/materials';
import { getNodeMap, getWallEndpoints, wallArcLength } from '../../core/geometry/planar';
import {
  displayNumberToMeters,
  formatArea,
  formatLength,
  metersToDisplayNumber,
  unitSuffix,
} from '../../core/geometry/units';
import { useFloorCraftStore } from '../../core/store/useFloorCraftStore';
import type { OpeningKind, RoomType, StairStyle } from '../../core/schema/types';

const MaterialSelector: React.FC<{
  label: string;
  materialId: string;
  colorOverride?: string;
  onChange: (materialId: string, colorOverride?: string) => void;
}> = ({ label, materialId, colorOverride, onChange }) => {
  const project = useFloorCraftStore((s) => s.getActiveProject());
  const customTextures = project?.customTextures ?? [];

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-[#4b5563]">{label}</label>
        <input
          type="color"
          value={
            colorOverride ||
            BUILTIN_MATERIALS.find((m) => m.id === materialId)?.color ||
            '#f7f6f2'
          }
          onChange={(e) => onChange(materialId, e.target.value)}
          className="h-6 w-7 cursor-pointer rounded border border-[#d5dae0] bg-white p-0.5"
          title="Custom tint color"
        />
      </div>
      <select
        value={materialId}
        onChange={(e) => onChange(e.target.value, undefined)}
        className="w-full rounded-lg border border-[#d5dae0] bg-white px-2.5 py-1.5 text-xs text-[#111315] focus:border-[#20bd57] focus:outline-none"
      >
        {customTextures.length > 0 && (
          <optgroup label="Custom textures">
            {customTextures.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label="Built in materials">
          {BUILTIN_MATERIALS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </optgroup>
      </select>
    </div>
  );
};

export const InspectorPanel: React.FC = () => {
  const project = useFloorCraftStore((s) => s.getActiveProject());
  const floor = useFloorCraftStore((s) => s.getActiveFloor());
  const selection = useFloorCraftStore((s) => s.selection);

  const {
    updateWall,
    splitWall,
    deleteWall,
    updateOpening,
    deleteOpening,
    updateRoom,
    rotateRoom,
    updateItem,
    updateStair,
    deleteStair,
    deleteSelected,
    duplicateSelected,
    groupSelected,
    ungroupSelected,
    toggleLockSelected,
    toggleHideSelected,
    unhideAll,
    updateFloor,
    rotateActiveFloor,
    updateEnvironment,
    setUnits,
    addMoodboardCard,
    notify,
  } = useFloorCraftStore();

  if (!project || !floor) return null;

  const uSuffix = unitSuffix(project.units);
  const hiddenCount =
    floor.items.filter((i) => i.hidden).length +
    floor.walls.filter((w) => w.hidden).length +
    floor.stairs.filter((s) => s.hidden).length;

  // WALL INSPECTOR
  if (selection.kind === 'wall' && selection.ids[0]) {
    const wall = floor.walls.find((w) => w.id === selection.ids[0]);
    if (wall) {
      const ep = getWallEndpoints(wall, getNodeMap(floor.nodes));
      const len = ep ? wallArcLength(ep.start, ep.end, wall.curveOffset) : 0;
      return (
        <aside className="flex h-full w-72 shrink-0 flex-col border-l border-[#e2e5e9] bg-white overflow-y-auto p-4 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#111315]">Wall segment</h2>
              <p className="fc-mono text-xs text-[#5f6670]">
                Length {formatLength(len, project.units)}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleLockSelected}
                className="rounded-lg border border-[#e2e5e9] p-1.5 text-[#374151] hover:bg-[#f1f3f5]"
                title={wall.locked ? 'Unlock wall' : 'Lock wall'}
              >
                {wall.locked ? <Lock size={15} /> : <LockOpen size={15} />}
              </button>
              <button
                type="button"
                onClick={() => deleteWall(wall.id)}
                className="rounded-lg border border-[#e2e5e9] p-1.5 text-[#dc2626] hover:bg-[#fee2e2]"
                title="Delete wall"
              >
                <Trash size={15} />
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-xs font-medium text-[#4b5563]">Thickness ({uSuffix})</span>
                <input
                  type="number"
                  step={0.02}
                  min={0.06}
                  max={1.2}
                  value={metersToDisplayNumber(wall.thickness, project.units)}
                  onChange={(e) =>
                    updateWall(wall.id, {
                      thickness: Math.max(0.06, displayNumberToMeters(Number(e.target.value), project.units)),
                    })
                  }
                  className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1.5 text-xs focus:border-[#20bd57] focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-[#4b5563]">Height ({uSuffix})</span>
                <input
                  type="number"
                  step={0.1}
                  min={0.4}
                  max={8}
                  value={metersToDisplayNumber(wall.height, project.units)}
                  onChange={(e) =>
                    updateWall(wall.id, {
                      height: Math.max(0.4, displayNumberToMeters(Number(e.target.value), project.units)),
                    })
                  }
                  className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1.5 text-xs focus:border-[#20bd57] focus:outline-none"
                />
              </label>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#4b5563]">Curved wall bulge</span>
                <span className="fc-mono text-[#5f6670]">
                  {formatLength(wall.curveOffset, project.units)}
                </span>
              </div>
              <input
                type="range"
                min={-1.8}
                max={1.8}
                step={0.05}
                value={wall.curveOffset}
                onChange={(e) => updateWall(wall.id, { curveOffset: Number(e.target.value) }, false)}
                className="w-full accent-[#20bd57]"
              />
              {Math.abs(wall.curveOffset) > 0.01 && (
                <button
                  type="button"
                  onClick={() => updateWall(wall.id, { curveOffset: 0 })}
                  className="text-xs font-semibold text-[#20bd57]"
                >
                  Straighten wall
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => splitWall(wall.id, 0.5)}
              className="fc-transition flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#d5dae0] bg-[#f8f9fb] py-2 text-xs font-semibold text-[#111315] hover:border-[#20bd57]"
            >
              <Scissors size={14} />
              Split wall & add corner
            </button>
          </div>

          <div className="space-y-3 border-t border-[#eceff2] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
              Dual Side Wall Finishes
            </h3>
            <MaterialSelector
              label="Side A finish"
              materialId={wall.frontMaterial.materialId}
              colorOverride={wall.frontMaterial.colorOverride}
              onChange={(materialId, colorOverride) =>
                updateWall(wall.id, { frontMaterial: { materialId, colorOverride } })
              }
            />
            <MaterialSelector
              label="Side B finish"
              materialId={wall.backMaterial.materialId}
              colorOverride={wall.backMaterial.colorOverride}
              onChange={(materialId, colorOverride) =>
                updateWall(wall.id, { backMaterial: { materialId, colorOverride } })
              }
            />
          </div>
        </aside>
      );
    }
  }

  // OPENING INSPECTOR
  if (selection.kind === 'opening' && selection.ids[0] && selection.parentWallId) {
    const wall = floor.walls.find((w) => w.id === selection.parentWallId);
    const op = wall?.openings.find((o) => o.id === selection.ids[0]);
    if (wall && op) {
      return (
        <aside className="flex h-full w-72 shrink-0 flex-col border-l border-[#e2e5e9] bg-white overflow-y-auto p-4 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#111315]">Door / Window Opening</h2>
            <button
              type="button"
              onClick={() => deleteOpening(wall.id, op.id)}
              className="rounded-lg border border-[#e2e5e9] p-1.5 text-[#dc2626] hover:bg-[#fee2e2]"
              title="Delete opening"
            >
              <Trash size={15} />
            </button>
          </div>

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#4b5563]">Opening style</span>
              <select
                value={op.kind}
                onChange={(e) => updateOpening(wall.id, op.id, { kind: e.target.value as OpeningKind })}
                className="w-full rounded-lg border border-[#d5dae0] px-2.5 py-1.5 text-xs focus:border-[#20bd57] focus:outline-none"
              >
                <option value="door">Single Hinged Door</option>
                <option value="double-door">Double Hinged Door</option>
                <option value="sliding-door">Sliding Glass Door</option>
                <option value="window">Standard Window</option>
                <option value="bay-window">Wide Bay Window</option>
                <option value="floor-window">Floor to Ceiling Window</option>
                <option value="arch">Open Architectural Arch</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-xs font-medium text-[#4b5563]">Width ({uSuffix})</span>
                <input
                  type="number"
                  step={0.05}
                  value={metersToDisplayNumber(op.width, project.units)}
                  onChange={(e) =>
                    updateOpening(wall.id, op.id, {
                      width: Math.max(0.4, displayNumberToMeters(Number(e.target.value), project.units)),
                    })
                  }
                  className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1.5 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-[#4b5563]">Height ({uSuffix})</span>
                <input
                  type="number"
                  step={0.05}
                  value={metersToDisplayNumber(op.height, project.units)}
                  onChange={(e) =>
                    updateOpening(wall.id, op.id, {
                      height: Math.max(0.4, displayNumberToMeters(Number(e.target.value), project.units)),
                    })
                  }
                  className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1.5 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-[#4b5563]">Sill height ({uSuffix})</span>
                <input
                  type="number"
                  step={0.05}
                  min={0}
                  value={metersToDisplayNumber(op.sillHeight, project.units)}
                  onChange={(e) =>
                    updateOpening(wall.id, op.id, {
                      sillHeight: Math.max(0, displayNumberToMeters(Number(e.target.value), project.units)),
                    })
                  }
                  className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1.5 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-[#4b5563]">Frame color</span>
                <input
                  type="color"
                  value={op.frameColor}
                  onChange={(e) => updateOpening(wall.id, op.id, { frameColor: e.target.value })}
                  className="h-8 w-full cursor-pointer rounded-lg border border-[#d5dae0] bg-white p-0.5"
                />
              </label>
            </div>

            {op.kind.includes('door') && (
              <>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateOpening(wall.id, op.id, { swing: op.swing === 'left' ? 'right' : 'left' })
                    }
                    className="flex-1 rounded-lg border border-[#d5dae0] py-1.5 text-xs font-semibold hover:bg-[#f1f3f5]"
                  >
                    Hinge: {op.swing}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateOpening(wall.id, op.id, { flip: !op.flip })}
                    className="flex-1 rounded-lg border border-[#d5dae0] py-1.5 text-xs font-semibold hover:bg-[#f1f3f5]"
                  >
                    Flip swing
                  </button>
                </div>
                <label className="block space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#4b5563]">3D open angle</span>
                    <span className="fc-mono">{op.openAngle}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={110}
                    value={op.openAngle}
                    onChange={(e) => updateOpening(wall.id, op.id, { openAngle: Number(e.target.value) }, false)}
                    className="w-full accent-[#20bd57]"
                  />
                </label>
              </>
            )}
          </div>
        </aside>
      );
    }
  }

  // ROOM INSPECTOR
  if (selection.kind === 'room' && selection.ids[0]) {
    const room = floor.rooms.find((r) => r.id === selection.ids[0]);
    if (room) {
      return (
        <aside className="flex h-full w-72 shrink-0 flex-col border-l border-[#e2e5e9] bg-white overflow-y-auto p-4 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#111315]">Room properties</h2>
              <p className="fc-mono text-xs text-[#5f6670]">
                {formatArea(room.area, project.units)} · {formatLength(room.perimeter, project.units)} perim
              </p>
            </div>
            <button
              type="button"
              onClick={toggleLockSelected}
              className="rounded-lg border border-[#e2e5e9] p-1.5 text-[#374151] hover:bg-[#f1f3f5]"
              title={room.locked ? 'Unlock room' : 'Lock room'}
            >
              {room.locked ? <Lock size={15} /> : <LockOpen size={15} />}
            </button>
          </div>

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#4b5563]">Room name</span>
              <input
                type="text"
                value={room.name}
                onChange={(e) => updateRoom(room.id, { name: e.target.value }, false)}
                className="w-full rounded-lg border border-[#d5dae0] px-2.5 py-1.5 text-xs focus:border-[#20bd57] focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#4b5563]">Room category</span>
              <select
                value={room.roomType}
                onChange={(e) => updateRoom(room.id, { roomType: e.target.value as RoomType })}
                className="w-full rounded-lg border border-[#d5dae0] px-2.5 py-1.5 text-xs focus:border-[#20bd57] focus:outline-none"
              >
                {['living', 'bedroom', 'kitchen', 'bathroom', 'dining', 'office', 'hallway', 'balcony', 'garage', 'outdoor', 'other'].map(
                  (t) => (
                    <option key={t} value={t}>
                      {t.charAt(0).toUpperCase() + t.slice(1)}
                    </option>
                  )
                )}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-xs font-medium text-[#4b5563]">Floor elev ({uSuffix})</span>
                <input
                  type="number"
                  step={0.05}
                  value={metersToDisplayNumber(room.floorElevation, project.units)}
                  onChange={(e) =>
                    updateRoom(room.id, {
                      floorElevation: displayNumberToMeters(Number(e.target.value), project.units),
                    })
                  }
                  className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1.5 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-[#4b5563]">Ceiling h ({uSuffix})</span>
                <input
                  type="number"
                  step={0.1}
                  min={1.8}
                  value={metersToDisplayNumber(room.ceilingHeight, project.units)}
                  onChange={(e) =>
                    updateRoom(room.id, {
                      ceilingHeight: Math.max(1.8, displayNumberToMeters(Number(e.target.value), project.units)),
                    })
                  }
                  className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1.5 text-xs"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#374151]">
              <input
                type="checkbox"
                checked={room.showCeiling}
                onChange={(e) => updateRoom(room.id, { showCeiling: e.target.checked })}
                className="accent-[#20bd57]"
              />
              Show ceiling slab in walkthrough
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => rotateRoom(room.id, 15)}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-[#d5dae0] py-1.5 text-xs font-semibold hover:bg-[#f1f3f5]"
              >
                <ArrowClockwise size={13} /> +15°
              </button>
              <button
                type="button"
                onClick={() => rotateRoom(room.id, 90)}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-[#d5dae0] py-1.5 text-xs font-semibold hover:bg-[#f1f3f5]"
              >
                <ArrowClockwise size={13} /> +90°
              </button>
            </div>
          </div>

          <div className="space-y-3 border-t border-[#eceff2] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
              Surfaces
            </h3>
            <MaterialSelector
              label="Floor material"
              materialId={room.floorMaterial.materialId}
              colorOverride={room.floorMaterial.colorOverride}
              onChange={(materialId, colorOverride) =>
                updateRoom(room.id, { floorMaterial: { ...room.floorMaterial, materialId, colorOverride } })
              }
            />
            <MaterialSelector
              label="Ceiling material"
              materialId={room.ceilingMaterial.materialId}
              colorOverride={room.ceilingMaterial.colorOverride}
              onChange={(materialId, colorOverride) =>
                updateRoom(room.id, { ceilingMaterial: { ...room.ceilingMaterial, materialId, colorOverride } })
              }
            />
          </div>
        </aside>
      );
    }
  }

  // ITEM(S) INSPECTOR
  if (selection.kind === 'item' && selection.ids.length > 0) {
    const primary = floor.items.find((i) => i.id === selection.ids[0]);
    if (primary) {
      const deg = (r: number) => Math.round((r * 180) / Math.PI);
      const rad = (d: number) => Number(((d * Math.PI) / 180).toFixed(4));
      return (
        <aside className="flex h-full w-72 shrink-0 flex-col border-l border-[#e2e5e9] bg-white overflow-y-auto p-4 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#111315]">
                {selection.ids.length > 1 ? `${selection.ids.length} items selected` : primary.name}
              </h2>
              <p className="text-xs text-[#5f6670]">
                {primary.groupId ? 'Part of grouped set' : 'Single object'}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleLockSelected}
                className="rounded-lg border border-[#e2e5e9] p-1.5 text-[#374151] hover:bg-[#f1f3f5]"
                title={primary.locked ? 'Unlock' : 'Lock'}
              >
                {primary.locked ? <Lock size={14} /> : <LockOpen size={14} />}
              </button>
              <button
                type="button"
                onClick={toggleHideSelected}
                className="rounded-lg border border-[#e2e5e9] p-1.5 text-[#374151] hover:bg-[#f1f3f5]"
                title="Hide object"
              >
                <EyeSlash size={14} />
              </button>
              <button
                type="button"
                onClick={duplicateSelected}
                className="rounded-lg border border-[#e2e5e9] p-1.5 text-[#374151] hover:bg-[#f1f3f5]"
                title="Duplicate"
              >
                <Copy size={14} />
              </button>
              <button
                type="button"
                onClick={deleteSelected}
                className="rounded-lg border border-[#e2e5e9] p-1.5 text-[#dc2626] hover:bg-[#fee2e2]"
                title="Delete"
              >
                <Trash size={14} />
              </button>
            </div>
          </div>

          {/* Grouping Actions */}
          {(selection.ids.length > 1 || primary.groupId) && (
            <div className="flex gap-2">
              {selection.ids.length > 1 && (
                <button
                  type="button"
                  onClick={groupSelected}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#111315] py-1.5 text-xs font-semibold text-white"
                >
                  <UsersThree size={14} /> Group items
                </button>
              )}
              {primary.groupId && (
                <button
                  type="button"
                  onClick={ungroupSelected}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#d5dae0] py-1.5 text-xs font-semibold text-[#111315]"
                >
                  Ungroup
                </button>
              )}
            </div>
          )}

          {/* Dimensions & Elevation */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
              Dimensions ({uSuffix})
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { k: 'width', label: 'Width' },
                  { k: 'depth', label: 'Depth' },
                  { k: 'height', label: 'Height' },
                ] as const
              ).map((f) => (
                <label key={f.k} className="space-y-1">
                  <span className="text-[11px] text-[#5f6670]">{f.label}</span>
                  <input
                    type="number"
                    step={0.05}
                    min={0.05}
                    value={metersToDisplayNumber(primary[f.k], project.units)}
                    onChange={(e) =>
                      updateItem(primary.id, {
                        [f.k]: Math.max(0.05, displayNumberToMeters(Number(e.target.value), project.units)),
                      })
                    }
                    className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
                  />
                </label>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[11px] text-[#5f6670]">Elevation Z ({uSuffix})</span>
                <input
                  type="number"
                  step={0.05}
                  min={0}
                  value={metersToDisplayNumber(primary.z, project.units)}
                  onChange={(e) =>
                    updateItem(primary.id, {
                      z: Math.max(0, displayNumberToMeters(Number(e.target.value), project.units)),
                    })
                  }
                  className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#5f6670]">Unit price ($)</span>
                <input
                  type="number"
                  step={10}
                  min={0}
                  value={primary.price ?? 0}
                  onChange={(e) => updateItem(primary.id, { price: Math.max(0, Number(e.target.value)) })}
                  className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
                />
              </label>
            </div>
          </div>

          {/* 3-Axis Rotation */}
          <div className="space-y-2 border-t border-[#eceff2] pt-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
                3 Axis Rotation
              </h3>
              <button
                type="button"
                onClick={() => updateItem(primary.id, { rotY: primary.rotY + Math.PI / 2 })}
                className="text-xs font-semibold text-[#20bd57]"
              >
                +90° Yaw
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { k: 'rotX', label: 'Pitch X' },
                  { k: 'rotY', label: 'Yaw Y' },
                  { k: 'rotZ', label: 'Roll Z' },
                ] as const
              ).map((r) => (
                <label key={r.k} className="space-y-1">
                  <span className="text-[11px] text-[#5f6670]">{r.label}</span>
                  <input
                    type="number"
                    step={5}
                    value={deg(primary[r.k])}
                    onChange={(e) => updateItem(primary.id, { [r.k]: rad(Number(e.target.value)) })}
                    className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Finish & Color */}
          <div className="space-y-2.5 border-t border-[#eceff2] pt-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
              Finish & Palette
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-between rounded-lg border border-[#e2e5e9] px-2 py-1.5 text-xs">
                <span>Primary</span>
                <input
                  type="color"
                  value={primary.primaryColor || '#d4cfc4'}
                  onChange={(e) => updateItem(primary.id, { primaryColor: e.target.value })}
                  className="h-5 w-6 cursor-pointer border-0 bg-transparent"
                />
              </label>
              <label className="flex items-center justify-between rounded-lg border border-[#e2e5e9] px-2 py-1.5 text-xs">
                <span>Accent</span>
                <input
                  type="color"
                  value={primary.secondaryColor || '#333840'}
                  onChange={(e) => updateItem(primary.id, { secondaryColor: e.target.value })}
                  className="h-5 w-6 cursor-pointer border-0 bg-transparent"
                />
              </label>
            </div>

            <MaterialSelector
              label="Override surface texture"
              materialId={primary.primaryMaterialId || 'paint-white'}
              colorOverride={primary.primaryColor}
              onChange={(materialId, colorOverride) =>
                updateItem(primary.id, { primaryMaterialId: materialId, primaryColor: colorOverride })
              }
            />

            <button
              type="button"
              onClick={() => {
                addMoodboardCard({
                  kind: 'item',
                  title: primary.name,
                  catalogId: primary.catalogId,
                  color: primary.primaryColor || '#d4cfc4',
                  price: primary.price,
                  x: 60 + Math.round(Math.random() * 140),
                  y: 60 + Math.round(Math.random() * 120),
                  width: 230,
                  height: 160,
                });
                notify(`Pinned ${primary.name} to Moodboard`, 'success');
              }}
              className="fc-transition flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#d5dae0] bg-[#f8f9fb] py-2 text-xs font-semibold text-[#111315] hover:border-[#20bd57]"
            >
              <PushPin size={14} />
              Pin to moodboard
            </button>
          </div>
        </aside>
      );
    }
  }

  // STAIR INSPECTOR
  if (selection.kind === 'stair' && selection.ids[0]) {
    const st = floor.stairs.find((s) => s.id === selection.ids[0]);
    if (st) {
      return (
        <aside className="flex h-full w-72 shrink-0 flex-col border-l border-[#e2e5e9] bg-white overflow-y-auto p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#111315]">Staircase</h2>
            <button
              type="button"
              onClick={() => deleteStair(st.id)}
              className="rounded-lg border border-[#e2e5e9] p-1.5 text-[#dc2626] hover:bg-[#fee2e2]"
            >
              <Trash size={15} />
            </button>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#4b5563]">Style</span>
            <select
              value={st.style}
              onChange={(e) => updateStair(st.id, { style: e.target.value as StairStyle })}
              className="w-full rounded-lg border border-[#d5dae0] px-2.5 py-1.5 text-xs"
            >
              <option value="straight">Straight Run</option>
              <option value="spiral">Spiral Staircase</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-xs text-[#5f6670]">Width ({uSuffix})</span>
              <input
                type="number"
                step={0.1}
                value={metersToDisplayNumber(st.width, project.units)}
                onChange={(e) =>
                  updateStair(st.id, { width: Math.max(0.6, displayNumberToMeters(Number(e.target.value), project.units)) })
                }
                className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-[#5f6670]">Length ({uSuffix})</span>
              <input
                type="number"
                step={0.1}
                value={metersToDisplayNumber(st.length, project.units)}
                onChange={(e) =>
                  updateStair(st.id, { length: Math.max(1.0, displayNumberToMeters(Number(e.target.value), project.units)) })
                }
                className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-[#5f6670]">Rise height ({uSuffix})</span>
              <input
                type="number"
                step={0.1}
                value={metersToDisplayNumber(st.height, project.units)}
                onChange={(e) =>
                  updateStair(st.id, { height: Math.max(1.2, displayNumberToMeters(Number(e.target.value), project.units)) })
                }
                className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-[#5f6670]">Steps</span>
              <input
                type="number"
                min={6}
                max={26}
                value={st.steps}
                onChange={(e) => updateStair(st.id, { steps: Math.max(6, Number(e.target.value)) })}
                className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => updateStair(st.id, { rotY: st.rotY + Math.PI / 2 })}
            className="w-full rounded-lg border border-[#d5dae0] py-1.5 text-xs font-semibold hover:bg-[#f1f3f5]"
          >
            Rotate stair +90°
          </button>
        </aside>
      );
    }
  }

  // DEFAULT FLOOR & SCENE SETTINGS INSPECTOR
  const totalFloorArea = floor.rooms.reduce((a, r) => a + r.area, 0);

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-l border-[#e2e5e9] bg-white overflow-y-auto p-4 space-y-5">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-bold text-[#111315]">
          <Stack size={16} className="text-[#20bd57]" />
          {floor.name}
        </h2>
        <p className="fc-mono mt-0.5 text-xs text-[#5f6670]">
          {formatArea(totalFloorArea, project.units)} · {floor.rooms.length} rooms · {floor.items.length} items
        </p>
      </div>

      {/* Floor Geometry & Roof */}
      <div className="space-y-3 border-t border-[#eceff2] pt-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
          Floor & Roof
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-xs text-[#5f6670]">Default wall h ({uSuffix})</span>
            <input
              type="number"
              step={0.1}
              value={metersToDisplayNumber(floor.defaultWallHeight, project.units)}
              onChange={(e) =>
                updateFloor(floor.id, {
                  defaultWallHeight: Math.max(1.8, displayNumberToMeters(Number(e.target.value), project.units)),
                })
              }
              className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#5f6670]">Level elev ({uSuffix})</span>
            <input
              type="number"
              step={0.1}
              value={metersToDisplayNumber(floor.elevationY, project.units)}
              onChange={(e) =>
                updateFloor(floor.id, {
                  elevationY: displayNumberToMeters(Number(e.target.value), project.units),
                })
              }
              className="fc-mono w-full rounded-lg border border-[#d5dae0] px-2 py-1 text-xs"
            />
          </label>
        </div>

        <label className="flex items-center justify-between rounded-xl border border-[#e2e5e9] bg-[#f8f9fb] px-3 py-2 text-xs font-semibold text-[#111315]">
          <span className="flex items-center gap-1.5">
            <House size={14} /> Show 3D roof
          </span>
          <input
            type="checkbox"
            checked={floor.showRoof}
            onChange={(e) => updateFloor(floor.id, { showRoof: e.target.checked })}
            className="accent-[#20bd57]"
          />
        </label>

        {floor.showRoof && (
          <div className="grid grid-cols-3 gap-1">
            {(['flat', 'gabled', 'hipped'] as const).map((rs) => (
              <button
                key={rs}
                type="button"
                onClick={() => updateFloor(floor.id, { roofStyle: rs })}
                className={`rounded-lg py-1 text-xs font-semibold capitalize ${
                  floor.roofStyle === rs
                    ? 'bg-[#111315] text-white'
                    : 'bg-[#f1f3f5] text-[#4b5563]'
                }`}
              >
                {rs}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => rotateActiveFloor(90)}
          className="fc-transition flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#d5dae0] py-1.5 text-xs font-semibold text-[#111315] hover:bg-[#f6f7f8]"
        >
          <ArrowClockwise size={14} />
          Rotate entire floor plan +90°
        </button>
      </div>

      {/* Units, Grid & Snapping */}
      <div className="space-y-3 border-t border-[#eceff2] pt-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
          Units & Drafting Grid
        </h3>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#f1f3f5] p-1">
          {(['metric', 'imperial'] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => setUnits(u)}
              className={`rounded-lg py-1 text-xs font-semibold capitalize ${
                project.units === u ? 'bg-white text-[#111315] shadow-xs' : 'text-[#5f6670]'
              }`}
            >
              {u === 'metric' ? 'Metric (m/cm)' : 'Imperial (ft/in)'}
            </button>
          ))}
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-[#5f6670]">Grid snap spacing</span>
          <select
            value={project.environment.gridSize}
            onChange={(e) => updateEnvironment({ gridSize: Number(e.target.value) })}
            className="w-full rounded-lg border border-[#d5dae0] px-2 py-1.5 text-xs"
          >
            <option value={0.1}>10 cm (fine)</option>
            <option value={0.25}>25 cm (standard)</option>
            <option value={0.5}>50 cm (coarse)</option>
            <option value={1}>100 cm (1 m)</option>
          </select>
        </label>

        <div className="space-y-1.5 text-xs text-[#374151]">
          {(
            [
              { k: 'showGrid', label: 'Show drafting grid' },
              { k: 'snapToGrid', label: 'Snap to grid' },
              { k: 'snapToObjects', label: 'Object & corner snapping' },
              { k: 'showDimensions', label: 'Show wall dimensions' },
              { k: 'showRoomLabels', label: 'Show room names & area' },
            ] as const
          ).map((opt) => (
            <label key={opt.k} className="flex items-center justify-between">
              <span>{opt.label}</span>
              <input
                type="checkbox"
                checked={project.environment[opt.k]}
                onChange={(e) => updateEnvironment({ [opt.k]: e.target.checked })}
                className="accent-[#20bd57]"
              />
            </label>
          ))}
          <label className="flex items-center justify-between pt-1">
            <span>2D canvas background</span>
            <input
              type="color"
              value={project.environment.canvasBgColor}
              onChange={(e) => updateEnvironment({ canvasBgColor: e.target.value })}
              className="h-6 w-7 cursor-pointer rounded border border-[#d5dae0]"
            />
          </label>
        </div>
      </div>

      {/* Hidden Objects Recovery */}
      {hiddenCount > 0 && (
        <div className="border-t border-[#eceff2] pt-3">
          <button
            type="button"
            onClick={unhideAll}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#fef3c7] py-2 text-xs font-semibold text-[#92400e]"
          >
            <Eye size={14} />
            Unhide {hiddenCount} hidden object{hiddenCount > 1 ? 's' : ''}
          </button>
        </div>
      )}
    </aside>
  );
};
