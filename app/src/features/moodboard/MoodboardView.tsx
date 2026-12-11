import React, { useRef, useState } from 'react';
import {
  DownloadSimple,
  Image as ImageIcon,
  NotePencil,
  Palette,
  Trash,
} from '@phosphor-icons/react';
import { BUILTIN_MATERIALS } from '../../catalog/materials';
import { formatCurrency } from '../../core/geometry/units';
import { useFloorCraftStore } from '../../core/store/useFloorCraftStore';
import type { MoodboardCard } from '../../core/schema/types';

export const MoodboardView: React.FC = () => {
  const project = useFloorCraftStore((s) => s.getActiveProject());
  const addMoodboardCard = useFloorCraftStore((s) => s.addMoodboardCard);
  const updateMoodboardCard = useFloorCraftStore((s) => s.updateMoodboardCard);
  const deleteMoodboardCard = useFloorCraftStore((s) => s.deleteMoodboardCard);
  const notify = useFloorCraftStore((s) => s.notify);

  const [dragging, setDragging] = useState<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);

  if (!project) return null;

  const handleAddNote = () => {
    addMoodboardCard({
      kind: 'note',
      title: 'Design Direction Note',
      body: 'Write lighting, fabric, or client preference notes here.',
      x: 48 + (project.moodboard.length % 5) * 36,
      y: 48 + (project.moodboard.length % 4) * 36,
      width: 260,
      height: 165,
    });
  };

  const handleAddSwatch = () => {
    const pick = BUILTIN_MATERIALS[project.moodboard.length % BUILTIN_MATERIALS.length];
    addMoodboardCard({
      kind: 'swatch',
      title: pick.name,
      materialId: pick.id,
      color: pick.color,
      x: 72 + (project.moodboard.length % 5) * 32,
      y: 72 + (project.moodboard.length % 4) * 32,
      width: 200,
      height: 150,
    });
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      notify('Image exceeds 6 MB limit.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      addMoodboardCard({
        kind: 'image',
        title: file.name.replace(/\.[^.]+$/, ''),
        imageUrl: reader.result,
        x: 90,
        y: 90,
        width: 280,
        height: 210,
      });
    };
    reader.readAsDataURL(file);
    if (imgInputRef.current) imgInputRef.current.value = '';
  };

  const handleExportPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 1000;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#f8f9fb';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#111315';
    ctx.font = '700 28px sans-serif';
    ctx.fillText(`${project.name} — Moodboard`, 40, 52);

    const drawCard = (c: MoodboardCard) => {
      const y = c.y + 50;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#d5dae0';
      ctx.lineWidth = 2;
      ctx.fillRect(c.x, y, c.width, c.height);
      ctx.strokeRect(c.x, y, c.width, c.height);

      if (c.color && (c.kind === 'swatch' || c.kind === 'item')) {
        ctx.fillStyle = c.color;
        ctx.fillRect(c.x + 12, y + 12, c.width - 24, c.height - 58);
      }
      ctx.fillStyle = '#111315';
      ctx.font = '600 15px sans-serif';
      ctx.fillText(c.title, c.x + 14, y + c.height - 20);
      if (c.kind === 'note' && c.body) {
        ctx.fillStyle = '#4b5563';
        ctx.font = '400 13px sans-serif';
        ctx.fillText(c.body.slice(0, 64), c.x + 14, y + 48);
      }
    };

    for (const c of project.moodboard) drawCard(c);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_moodboard.png`;
    a.click();
    notify('Exported moodboard PNG', 'success');
  };

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden bg-[#f6f7f9]"
      onPointerMove={(e) => {
        if (!dragging) return;
        const dx = e.clientX - dragging.startX;
        const dy = e.clientY - dragging.startY;
        updateMoodboardCard(dragging.id, {
          x: Math.max(12, Math.round(dragging.origX + dx)),
          y: Math.max(12, Math.round(dragging.origY + dy)),
        });
      }}
      onPointerUp={() => setDragging(null)}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e5e9] bg-white px-5 py-3">
        <div>
          <h2 className="text-sm font-bold text-[#111315]">Visual Moodboard</h2>
          <p className="text-xs text-[#5f6670]">
            Arrange swatches, inspiration imagery, 3D snapshots, and furniture picks for client presentations
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={imgInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleUploadImage}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleAddSwatch}
            className="fc-transition flex items-center gap-1.5 rounded-xl border border-[#d5dae0] bg-white px-3 py-1.5 text-xs font-semibold text-[#111315] hover:border-[#20bd57]"
          >
            <Palette size={15} /> Add swatch
          </button>
          <button
            type="button"
            onClick={handleAddNote}
            className="fc-transition flex items-center gap-1.5 rounded-xl border border-[#d5dae0] bg-white px-3 py-1.5 text-xs font-semibold text-[#111315] hover:border-[#20bd57]"
          >
            <NotePencil size={15} /> Add note
          </button>
          <button
            type="button"
            onClick={() => imgInputRef.current?.click()}
            className="fc-transition flex items-center gap-1.5 rounded-xl border border-[#d5dae0] bg-white px-3 py-1.5 text-xs font-semibold text-[#111315] hover:border-[#20bd57]"
          >
            <ImageIcon size={15} /> Add photo
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            className="fc-transition flex items-center gap-1.5 rounded-xl bg-[#20bd57] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#199f47]"
          >
            <DownloadSimple size={15} weight="bold" /> Export PNG
          </button>
        </div>
      </div>

      {/* Draggable Dot-Grid Canvas */}
      <div
        className="relative flex-1 overflow-auto"
        style={{
          backgroundImage: 'radial-gradient(#cbd2da 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        {project.moodboard.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <h3 className="text-base font-semibold text-[#111315]">Your moodboard is ready</h3>
            <p className="mt-1 max-w-sm text-xs text-[#5f6670]">
              Add material swatches, design notes, inspiration photos, or pin items and 3D snapshots from the studio.
            </p>
          </div>
        )}

        {project.moodboard.map((card) => (
          <div
            key={card.id}
            style={{
              left: card.x,
              top: card.y,
              width: card.width,
              minHeight: card.height,
              zIndex: card.zIndex,
            }}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('input,textarea,button')) return;
              setDragging({
                id: card.id,
                startX: e.clientX,
                startY: e.clientY,
                origX: card.x,
                origY: card.y,
              });
            }}
            className="absolute flex cursor-grab flex-col overflow-hidden rounded-2xl border border-[#d5dae0] bg-white p-3 shadow-sm active:cursor-grabbing"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <input
                type="text"
                value={card.title}
                onChange={(e) => updateMoodboardCard(card.id, { title: e.target.value })}
                className="w-full bg-transparent text-xs font-bold text-[#111315] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => deleteMoodboardCard(card.id)}
                className="rounded p-1 text-[#9ca3af] hover:bg-[#fee2e2] hover:text-[#dc2626]"
                aria-label="Remove moodboard card"
              >
                <Trash size={13} />
              </button>
            </div>

            {card.kind === 'swatch' && (
              <div className="flex flex-1 flex-col gap-2">
                <div
                  className="h-20 w-full rounded-lg border border-black/10"
                  style={{ backgroundColor: card.color || '#c49b66' }}
                />
                <div className="flex items-center justify-between">
                  <span className="fc-mono text-[11px] uppercase text-[#5f6670]">
                    {card.color}
                  </span>
                  <input
                    type="color"
                    value={card.color || '#c49b66'}
                    onChange={(e) => updateMoodboardCard(card.id, { color: e.target.value })}
                    className="h-5 w-6 cursor-pointer border-0 bg-transparent"
                  />
                </div>
              </div>
            )}

            {card.kind === 'note' && (
              <textarea
                value={card.body || ''}
                onChange={(e) => updateMoodboardCard(card.id, { body: e.target.value })}
                rows={4}
                className="w-full flex-1 resize-none rounded-lg bg-[#f8f9fb] p-2 text-xs leading-relaxed text-[#374151] focus:outline-none"
              />
            )}

            {card.kind === 'item' && (
              <div className="flex flex-1 flex-col justify-between gap-2">
                <div
                  className="flex h-20 items-center justify-center rounded-lg border border-[#eceff2]"
                  style={{ backgroundColor: card.color || '#d4cfc4' }}
                >
                  <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#111315]">
                    Catalog Pick
                  </span>
                </div>
                {card.price !== undefined && (
                  <div className="fc-mono text-xs font-bold text-[#116431]">
                    {formatCurrency(card.price)}
                  </div>
                )}
              </div>
            )}

            {(card.kind === 'image' || card.kind === 'snapshot') && card.imageUrl && (
              <img
                src={card.imageUrl}
                alt={card.title}
                className="h-36 w-full rounded-lg object-cover pointer-events-none"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
