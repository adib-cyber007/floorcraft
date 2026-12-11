import React, { useMemo, useRef, useState } from 'react';
import {
  Armchair,
  Bathtub,
  CookingPot,
  Cube,
  DoorOpen,
  Eyedropper,
  FlowerLotus,
  Hammer,
  Image as ImageIcon,
  Lamp,
  MagnifyingGlass,
  PaintRoller,
  Plus,
  Ruler,
  Scissors,
  Stairs,
  Tree,
  UploadSimple,
  Wall as WallIcon,
} from '@phosphor-icons/react';
import { BUILTIN_MATERIALS, type MaterialCategory } from '../../catalog/materials';
import { CATALOG_ITEMS, DOMAIN_META, type CatalogItemDef } from '../../catalog/registry';
import { uid } from '../../core/geometry/planar';
import { formatCurrency, formatLength } from '../../core/geometry/units';
import { useFloorCraftStore } from '../../core/store/useFloorCraftStore';
import type { CatalogDomain, OpeningKind, RoomShapePreset } from '../../core/schema/types';

const DOMAIN_ICONS: Record<CatalogDomain, React.ReactNode> = {
  construction: <Hammer size={18} />,
  furniture: <Armchair size={18} />,
  kitchen: <CookingPot size={18} />,
  bathroom: <Bathtub size={18} />,
  lighting: <Lamp size={18} />,
  decor: <FlowerLotus size={18} />,
  outdoor: <Tree size={18} />,
  materials: <PaintRoller size={18} />,
};

const MATERIAL_CATS: Array<{ id: MaterialCategory | 'all' | 'custom'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'wood', label: 'Wood' },
  { id: 'paint', label: 'Paint' },
  { id: 'tile', label: 'Tile' },
  { id: 'stone', label: 'Stone' },
  { id: 'wallpaper', label: 'Wallpaper' },
  { id: 'fabric', label: 'Fabric' },
  { id: 'outdoor', label: 'Outdoor' },
  { id: 'custom', label: 'Custom' },
];

export const CatalogDrawer: React.FC = () => {
  const project = useFloorCraftStore((s) => s.getActiveProject());
  const activeTool = useFloorCraftStore((s) => s.activeTool);
  const roomPreset = useFloorCraftStore((s) => s.roomPreset);
  const activeOpeningKind = useFloorCraftStore((s) => s.activeOpeningKind);
  const pendingCatalogId = useFloorCraftStore((s) => s.pendingCatalogId);
  const pendingCustomModelId = useFloorCraftStore((s) => s.pendingCustomModelId);
  const selection = useFloorCraftStore((s) => s.selection);

  const {
    setActiveTool,
    setRoomPreset,
    setActiveOpeningKind,
    setPendingCatalogId,
    setPendingCustomModelId,
    setEyedropperSample,
    applyMaterialRef,
    addCustomTexture,
    addStair,
    setModal,
    notify,
  } = useFloorCraftStore();

  const [domain, setDomain] = useState<CatalogDomain>('construction');
  const [search, setSearch] = useState('');
  const [matCat, setMatCat] = useState<MaterialCategory | 'all' | 'custom'>('all');
  const texInputRef = useRef<HTMLInputElement>(null);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CATALOG_ITEMS.filter((item) => {
      if (!q && item.domain !== domain) return false;
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          item.subcategory.toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [domain, search]);

  const filteredMaterials = useMemo(() => {
    if (matCat === 'custom') return [];
    const q = search.trim().toLowerCase();
    return BUILTIN_MATERIALS.filter((m) => {
      if (matCat !== 'all' && m.category !== matCat) return false;
      if (q && !m.name.toLowerCase().includes(q) && !m.category.includes(q)) return false;
      return true;
    });
  }, [matCat, search]);

  if (!project) return null;

  const handleApplyMaterialQuick = (materialId: string, name: string) => {
    const ref = { materialId };
    if (selection.kind === 'room' && selection.ids[0]) {
      applyMaterialRef('room-floor', selection.ids[0], ref);
      notify(`Applied ${name} to selected room floor`, 'success');
    } else if (selection.kind === 'wall' && selection.ids[0]) {
      applyMaterialRef('wall-front', selection.ids[0], ref);
      applyMaterialRef('wall-back', selection.ids[0], ref);
      notify(`Applied ${name} to selected wall`, 'success');
    } else if (selection.kind === 'item' && selection.ids[0]) {
      applyMaterialRef('item', selection.ids[0], ref);
      notify(`Applied ${name} to selected object`, 'success');
    } else {
      setEyedropperSample({ materialId, sourceLabel: name });
      setActiveTool('eyedropper');
      notify(`Loaded ${name} into brush. Click any wall, room, or item to apply.`, 'info');
    }
  };

  const handleTextureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      notify('Texture upload failed. Keep texture images under 6 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      addCustomTexture({
        id: uid('tex'),
        name: file.name.replace(/\.[^.]+$/, ''),
        dataUrl: reader.result,
        repeatX: 1,
        repeatY: 1,
        roughness: 0.72,
        metalness: 0.04,
      });
      setMatCat('custom');
    };
    reader.readAsDataURL(file);
    if (texInputRef.current) texInputRef.current.value = '';
  };

  const renderItemCard = (item: CatalogItemDef) => {
    const active = pendingCatalogId === item.id;
    return (
      <button
        key={item.id}
        type="button"
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData('application/floorcraft-catalog', item.id);
        }}
        onClick={() => setPendingCatalogId(active ? null : item.id)}
        className={`fc-transition group flex flex-col justify-between rounded-xl border p-2.5 text-left active:scale-[0.98] ${
          active
            ? 'border-[#20bd57] bg-[#e9f9ef]'
            : 'border-[#e2e5e9] bg-white hover:border-[#b9c2cc]'
        }`}
      >
        <div className="mb-2 flex h-12 w-full items-center justify-center rounded-lg border border-[#eceff2] bg-[#f8f9fb]">
          <div className="flex items-center gap-1.5">
            <span
              className="h-6 w-8 rounded border border-black/15"
              style={{ backgroundColor: item.primaryColor }}
            />
            <span
              className="h-4 w-3 rounded border border-black/15"
              style={{ backgroundColor: item.secondaryColor }}
            />
          </div>
        </div>
        <div className="line-clamp-2 text-xs font-semibold text-[#111315]">{item.name}</div>
        <div className="fc-mono mt-1 flex items-center justify-between text-[10px] text-[#5f6670]">
          <span>
            {formatLength(item.width, project.units, true)}×{formatLength(item.depth, project.units, true)}
          </span>
          <span>{formatCurrency(item.price)}</span>
        </div>
      </button>
    );
  };

  return (
    <aside className="flex h-full w-76 shrink-0 border-r border-[#e2e5e9] bg-white">
      {/* Narrow Domain Icon Rail */}
      <div className="flex w-16 shrink-0 flex-col items-center gap-1 border-r border-[#e2e5e9] bg-[#f8f9fb] py-2">
        {DOMAIN_META.map((d) => {
          const active = domain === d.id && !search.trim();
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                setDomain(d.id);
                setSearch('');
              }}
              className={`fc-transition flex w-13 flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[10px] font-semibold focus:outline-none focus:ring-2 focus:ring-[#20bd57] ${
                active
                  ? 'bg-[#111315] text-[#25e459]'
                  : 'text-[#5f6670] hover:bg-[#eceff2] hover:text-[#111315]'
              }`}
              title={d.description}
            >
              {DOMAIN_ICONS[d.id]}
              <span>{d.label}</span>
            </button>
          );
        })}

        <div className="mt-auto pt-2">
          <button
            type="button"
            onClick={() => setModal('importModel', true)}
            className="fc-transition flex w-13 flex-col items-center justify-center gap-0.5 rounded-xl border border-[#d5dae0] bg-white py-2 text-[10px] font-semibold text-[#111315] hover:border-[#20bd57] hover:text-[#16a34a]"
            title="Import custom 3D model (.glb, .gltf, .obj)"
          >
            <Cube size={17} />
            <span>3D File</span>
          </button>
        </div>
      </div>

      {/* Panel Body */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="border-b border-[#eceff2] p-3">
          <div className="relative">
            <MagnifyingGlass
              size={14}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6b7280]"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search catalog & tools"
              className="w-full rounded-lg border border-[#d5dae0] bg-[#f8f9fb] py-1.5 pl-8 pr-2.5 text-xs text-[#111315] placeholder:text-[#8b939e] focus:border-[#20bd57] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {/* CONSTRUCTION DOMAIN */}
          {domain === 'construction' && !search.trim() && (
            <>
              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
                  Walls & Structure
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTool('wall')}
                    className={`fc-transition flex flex-col items-start gap-1 rounded-xl border p-2.5 text-xs font-semibold ${
                      activeTool === 'wall'
                        ? 'border-[#20bd57] bg-[#e9f9ef] text-[#116431]'
                        : 'border-[#e2e5e9] bg-white text-[#111315] hover:bg-[#f6f7f8]'
                    }`}
                  >
                    <WallIcon size={18} />
                    <span>Draw wall</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTool('curved-wall')}
                    className={`fc-transition flex flex-col items-start gap-1 rounded-xl border p-2.5 text-xs font-semibold ${
                      activeTool === 'curved-wall'
                        ? 'border-[#20bd57] bg-[#e9f9ef] text-[#116431]'
                        : 'border-[#e2e5e9] bg-white text-[#111315] hover:bg-[#f6f7f8]'
                    }`}
                  >
                    <WallIcon size={18} />
                    <span>Curved wall</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTool('split-wall')}
                    className={`fc-transition flex flex-col items-start gap-1 rounded-xl border p-2.5 text-xs font-semibold ${
                      activeTool === 'split-wall'
                        ? 'border-[#20bd57] bg-[#e9f9ef] text-[#116431]'
                        : 'border-[#e2e5e9] bg-white text-[#111315] hover:bg-[#f6f7f8]'
                    }`}
                  >
                    <Scissors size={18} />
                    <span>Add corner</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTool('ruler')}
                    className={`fc-transition flex flex-col items-start gap-1 rounded-xl border p-2.5 text-xs font-semibold ${
                      activeTool === 'ruler'
                        ? 'border-[#20bd57] bg-[#e9f9ef] text-[#116431]'
                        : 'border-[#e2e5e9] bg-white text-[#111315] hover:bg-[#f6f7f8]'
                    }`}
                  >
                    <Ruler size={18} />
                    <span>Measure ruler</span>
                  </button>
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
                  Stamp Room Shapes
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'rectangle', label: 'Rectangle' },
                      { id: 'l-shape', label: 'L Shape' },
                      { id: 't-shape', label: 'T Shape' },
                      { id: 'octagon', label: 'Octagon' },
                    ] as Array<{ id: RoomShapePreset; label: string }>
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setRoomPreset(p.id);
                        setActiveTool('room');
                      }}
                      className={`fc-transition rounded-xl border px-2.5 py-2 text-left text-xs font-semibold ${
                        activeTool === 'room' && roomPreset === p.id
                          ? 'border-[#20bd57] bg-[#e9f9ef] text-[#116431]'
                          : 'border-[#e2e5e9] bg-white text-[#111315] hover:bg-[#f6f7f8]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
                  Doors, Windows & Arches
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { kind: 'door', tool: 'door', label: 'Door' },
                      { kind: 'double-door', tool: 'door', label: 'Double' },
                      { kind: 'sliding-door', tool: 'door', label: 'Sliding' },
                      { kind: 'window', tool: 'window', label: 'Window' },
                      { kind: 'bay-window', tool: 'window', label: 'Bay win' },
                      { kind: 'floor-window', tool: 'window', label: 'Tall win' },
                      { kind: 'arch', tool: 'arch', label: 'Wall arch' },
                    ] as Array<{ kind: OpeningKind; tool: 'door' | 'window' | 'arch'; label: string }>
                  ).map((o) => {
                    const active = activeTool === o.tool && activeOpeningKind === o.kind;
                    return (
                      <button
                        key={o.kind}
                        type="button"
                        onClick={() => {
                          setActiveOpeningKind(o.kind);
                          setActiveTool(o.tool);
                        }}
                        className={`fc-transition flex items-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold ${
                          active
                            ? 'border-[#20bd57] bg-[#e9f9ef] text-[#116431]'
                            : 'border-[#e2e5e9] bg-white text-[#111315] hover:bg-[#f6f7f8]'
                        }`}
                      >
                        <DoorOpen size={13} className="shrink-0" />
                        <span>{o.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
                  Stairs & Blueprint Trace
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => addStair(0, 0, 'straight')}
                    className="fc-transition flex items-center gap-1.5 rounded-xl border border-[#e2e5e9] bg-white px-2.5 py-2 text-xs font-semibold text-[#111315] hover:bg-[#f6f7f8]"
                  >
                    <Stairs size={15} />
                    Straight stair
                  </button>
                  <button
                    type="button"
                    onClick={() => addStair(0, 0, 'spiral')}
                    className="fc-transition flex items-center gap-1.5 rounded-xl border border-[#e2e5e9] bg-white px-2.5 py-2 text-xs font-semibold text-[#111315] hover:bg-[#f6f7f8]"
                  >
                    <Stairs size={15} />
                    Spiral stair
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal('underlay', true)}
                    className="fc-transition col-span-2 flex items-center justify-center gap-2 rounded-xl border border-[#d5dae0] bg-[#f8f9fb] px-3 py-2 text-xs font-semibold text-[#111315] hover:border-[#20bd57] hover:bg-white"
                  >
                    <ImageIcon size={15} />
                    Blueprint underlay image
                  </button>
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
                  Structural Elements
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {CATALOG_ITEMS.filter((i) => i.domain === 'construction').map(renderItemCard)}
                </div>
              </section>
            </>
          )}

          {/* MATERIALS / FINISHES DOMAIN */}
          {domain === 'materials' && !search.trim() && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTool('eyedropper')}
                  className={`fc-transition flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold ${
                    activeTool === 'eyedropper'
                      ? 'border-[#20bd57] bg-[#e9f9ef] text-[#116431]'
                      : 'border-[#e2e5e9] bg-white text-[#111315] hover:bg-[#f6f7f8]'
                  }`}
                >
                  <Eyedropper size={14} />
                  Eyedropper
                </button>
                <input
                  ref={texInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleTextureUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => texInputRef.current?.click()}
                  className="fc-transition flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#e2e5e9] bg-white px-2.5 py-2 text-xs font-semibold text-[#111315] hover:border-[#20bd57]"
                >
                  <UploadSimple size={14} />
                  Upload texture
                </button>
              </div>

              <div className="flex flex-wrap gap-1">
                {MATERIAL_CATS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setMatCat(c.id)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      matCat === c.id
                        ? 'bg-[#111315] text-white'
                        : 'bg-[#f1f3f5] text-[#4b5563] hover:bg-[#e5e7eb]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {matCat === 'custom' ? (
                project.customTextures.length === 0 ? (
                  <div className="rounded-xl border border-[#e2e5e9] bg-[#f8f9fb] p-4 text-center text-xs text-[#5f6670]">
                    No custom textures yet. Upload a tile, wood, or fabric photo to use on any wall or floor.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {project.customTextures.map((tex) => (
                      <button
                        key={tex.id}
                        type="button"
                        onClick={() => handleApplyMaterialQuick(tex.id, tex.name)}
                        className="fc-transition flex flex-col overflow-hidden rounded-xl border border-[#e2e5e9] bg-white p-1.5 text-left hover:border-[#20bd57]"
                      >
                        <img
                          src={tex.dataUrl}
                          alt={tex.name}
                          className="h-14 w-full rounded-lg object-cover"
                        />
                        <span className="mt-1.5 truncate px-0.5 text-xs font-semibold text-[#111315]">
                          {tex.name}
                        </span>
                      </button>
                    ))}
                  </div>
                )
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {filteredMaterials.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleApplyMaterialQuick(m.id, m.name)}
                      className="fc-transition flex flex-col rounded-xl border border-[#e2e5e9] bg-white p-2 text-left hover:border-[#20bd57]"
                    >
                      <div
                        className="h-11 w-full rounded-lg border border-black/10"
                        style={{
                          backgroundColor: m.color,
                          backgroundImage:
                            m.pattern !== 'solid' && m.accentColor
                              ? `repeating-linear-gradient(45deg, transparent, transparent 6px, ${m.accentColor}44 6px, ${m.accentColor}44 8px)`
                              : undefined,
                        }}
                      />
                      <span className="mt-1.5 line-clamp-1 text-xs font-semibold text-[#111315]">
                        {m.name}
                      </span>
                      <span className="fc-mono text-[10px] text-[#6b7280]">
                        ${m.pricePerSqm}/m²
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* FURNITURE & OTHER OBJECT DOMAINS OR SEARCH RESULTS */}
          {(search.trim() || (domain !== 'construction' && domain !== 'materials')) && (
            <>
              {project.customModels.length > 0 && !search.trim() && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
                      Imported 3D Models
                    </h3>
                    <button
                      type="button"
                      onClick={() => setModal('importModel', true)}
                      className="text-xs font-semibold text-[#20bd57]"
                    >
                      <Plus size={12} className="inline" /> Add
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {project.customModels.map((cm) => {
                      const active = pendingCustomModelId === cm.id;
                      return (
                        <button
                          key={cm.id}
                          type="button"
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData('application/floorcraft-custom-model', cm.id)
                          }
                          onClick={() => setPendingCustomModelId(active ? null : cm.id)}
                          className={`fc-transition flex flex-col rounded-xl border p-2 text-left ${
                            active
                              ? 'border-[#20bd57] bg-[#e9f9ef]'
                              : 'border-[#e2e5e9] bg-white hover:border-[#b9c2cc]'
                          }`}
                        >
                          <div className="mb-1.5 flex h-10 items-center justify-center rounded-lg bg-[#f1f3f5] text-[#4b5563]">
                            <Cube size={20} />
                          </div>
                          <span className="truncate text-xs font-semibold text-[#111315]">
                            {cm.name}
                          </span>
                          <span className="fc-mono text-[10px] uppercase text-[#6b7280]">
                            {cm.format} · {formatCurrency(cm.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {filteredItems.length === 0 ? (
                <div className="rounded-xl border border-[#e2e5e9] bg-[#f8f9fb] p-4 text-center text-xs text-[#5f6670]">
                  No matching catalog items found.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">{filteredItems.map(renderItemCard)}</div>
              )}
            </>
          )}
        </div>
      </div>
    </aside>
  );
};
