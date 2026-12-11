import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Cube,
  Eye,
  Heart,
  MagnifyingGlass,
  Square,
  Stack,
  X,
} from '@phosphor-icons/react';
import { formatArea } from '../../core/geometry/units';
import { useFloorCraftStore } from '../../core/store/useFloorCraftStore';
import { FloorMiniPreview } from '../workspace/FloorMiniPreview';
import { getGalleryEntries, type GalleryCategory, type GalleryEntry } from './galleryCatalog';

interface Props {
  embedded?: boolean;
  onBack?: () => void;
  onOpenStudio?: () => void;
}

const CATEGORIES: Array<{ id: GalleryCategory; label: string }> = [
  { id: 'all', label: 'All plans' },
  { id: 'studio', label: 'Studios' },
  { id: 'apartment', label: 'Apartments' },
  { id: 'house', label: 'Houses' },
  { id: 'office', label: 'Offices' },
  { id: 'outdoor', label: 'Outdoor & Villas' },
];

export const GalleryView: React.FC<Props> = ({ embedded = false, onBack }) => {
  const importProjectJson = useFloorCraftStore((s) => s.importProjectJson);
  const setViewMode = useFloorCraftStore((s) => s.setViewMode);

  const entries = useMemo(() => getGalleryEntries(), []);
  const [category, setCategory] = useState<GalleryCategory>('all');
  const [query, setQuery] = useState('');
  const [likedIds, setLikedIds] = useState<Set<string>>(() => new Set());
  const [activeEntry, setActiveEntry] = useState<GalleryEntry | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (category !== 'all' && e.category !== category) return false;
      if (q) {
        return (
          e.title.toLowerCase().includes(q) ||
          e.author.toLowerCase().includes(q) ||
          e.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [entries, category, query]);

  const cloneAndOpen = (entry: GalleryEntry, mode: '2d' | '3d') => {
    const cloned = JSON.parse(JSON.stringify(entry.project));
    importProjectJson(cloned);
    setViewMode(mode);
    setActiveEntry(null);
  };

  const toggleLike = (id: string) => {
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const content = (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`fc-transition rounded-full px-3.5 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#20bd57] ${
                category === c.id
                  ? 'bg-[#111315] text-white'
                  : 'border border-[#e2e5e9] bg-white text-[#4b5563] hover:border-[#b9c2cc] hover:text-[#111315]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <MagnifyingGlass
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by room, style, or author"
            className="w-full rounded-full border border-[#d5dae0] bg-white py-2 pl-9 pr-4 text-xs text-[#111315] placeholder:text-[#8b939e] focus:border-[#20bd57] focus:outline-none"
          />
        </div>
      </div>

      {/* Blueprint Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#e2e5e9] bg-white p-12 text-center">
          <p className="text-sm font-semibold text-[#111315]">No gallery plans match that filter</p>
          <p className="mt-1 text-xs text-[#5f6670]">
            Clear the search query or pick another category above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((entry) => {
            const totalArea = entry.project.floors.reduce(
              (acc, f) => acc + f.rooms.reduce((ra, r) => ra + r.area, 0),
              0
            );
            const isLiked = likedIds.has(entry.id);
            return (
              <article
                key={entry.id}
                className="fc-transition group flex flex-col overflow-hidden rounded-2xl border border-[#e2e5e9] bg-white p-2 hover:border-[#b9c2cc]"
              >
                <button
                  type="button"
                  onClick={() => setActiveEntry(entry)}
                  className="relative h-48 w-full overflow-hidden rounded-lg border border-[#eceff2] bg-[#f8f9fb] focus:outline-none focus:ring-2 focus:ring-[#20bd57]"
                >
                  <FloorMiniPreview project={entry.project} className="h-full w-full" />
                  <span className="fc-transition absolute bottom-2 right-2 rounded-full bg-[#111315]/85 px-3 py-1 text-xs font-semibold text-white opacity-0 group-hover:opacity-100">
                    Inspect blueprint
                  </span>
                </button>

                <div className="flex flex-1 flex-col justify-between px-2 pt-3 pb-1">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveEntry(entry)}
                        className="text-left text-base font-semibold text-[#111315] hover:text-[#20bd57]"
                      >
                        {entry.title}
                      </button>
                      <span className="fc-mono shrink-0 rounded-md bg-[#f1f3f5] px-2 py-0.5 text-xs font-medium text-[#374151]">
                        {formatArea(totalArea, 'metric')}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#5f6670]">
                      By {entry.author} · {entry.location}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {entry.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-[#f6f7f8] px-2 py-0.5 text-[11px] font-medium text-[#5f6670]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#f0f2f5] pt-2.5">
                    <div className="fc-mono flex items-center gap-3 text-xs text-[#5f6670]">
                      <button
                        type="button"
                        onClick={() => toggleLike(entry.id)}
                        className={`flex items-center gap-1 ${
                          isLiked ? 'font-semibold text-[#dc2626]' : 'hover:text-[#111315]'
                        }`}
                        aria-label={`Favorite ${entry.title}`}
                      >
                        <Heart size={14} weight={isLiked ? 'fill' : 'regular'} />
                        {entry.likes + (isLiked ? 1 : 0)}
                      </button>
                      <span className="flex items-center gap-1">
                        <Eye size={14} />
                        {entry.views.toLocaleString()}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => cloneAndOpen(entry, '3d')}
                      className="fc-transition flex items-center gap-1 rounded-full bg-[#e9f9ef] px-3 py-1 text-xs font-semibold text-[#116431] hover:bg-[#20bd57] hover:text-white active:scale-[0.98]"
                    >
                      <Cube size={13} weight="bold" />
                      Open in 3D
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Project Detail Showcase Modal */}
      {activeEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#e2e5e9] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#eceff2] px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-[#111315]">{activeEntry.title}</h3>
                <p className="text-xs text-[#5f6670]">
                  Designed by {activeEntry.author} · {activeEntry.location} · {activeEntry.publishedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveEntry(null)}
                className="rounded-lg p-1.5 text-[#5f6670] hover:bg-[#f1f3f5]"
                aria-label="Close detail"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-5">
              <div className="md:col-span-3 space-y-4">
                <div className="h-72 w-full overflow-hidden rounded-xl border border-[#e2e5e9] bg-[#f8f9fb]">
                  <FloorMiniPreview project={activeEntry.project} className="h-full w-full" />
                </div>
                <div className="rounded-xl border border-[#e2e5e9] bg-[#f8f9fb] p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
                    Designer notes
                  </h4>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#374151]">
                    {activeEntry.notes}
                  </p>
                </div>
              </div>

              <div className="md:col-span-2 flex flex-col justify-between space-y-4">
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-[#e2e5e9] bg-white p-3">
                      <div className="text-xs text-[#5f6670]">Total Area</div>
                      <div className="fc-mono mt-1 text-base font-bold text-[#111315]">
                        {formatArea(
                          activeEntry.project.floors.reduce(
                            (acc, f) => acc + f.rooms.reduce((ra, r) => ra + r.area, 0),
                            0
                          ),
                          'metric'
                        )}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#e2e5e9] bg-white p-3">
                      <div className="text-xs text-[#5f6670]">Levels</div>
                      <div className="fc-mono mt-1 flex items-center gap-1 text-base font-bold text-[#111315]">
                        <Stack size={15} className="text-[#20bd57]" />
                        {activeEntry.project.floors.length}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
                      Room Schedule
                    </h4>
                    <div className="divide-y divide-[#f1f3f5] rounded-xl border border-[#e2e5e9]">
                      {activeEntry.project.floors.flatMap((f) =>
                        f.rooms.map((r) => (
                          <div
                            key={r.id}
                            className="flex items-center justify-between px-3 py-2 text-xs"
                          >
                            <span className="font-semibold text-[#111315]">{r.name}</span>
                            <span className="fc-mono text-[#5f6670]">
                              {formatArea(r.area, 'metric')}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {activeEntry.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-full border border-[#e2e5e9] bg-[#f8f9fb] px-2.5 py-1 text-xs font-medium text-[#4b5563]"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => cloneAndOpen(activeEntry, '3d')}
                    className="fc-transition flex w-full items-center justify-center gap-2 rounded-full bg-[#20bd57] py-2.5 text-sm font-semibold text-white hover:bg-[#199f47] active:scale-[0.98]"
                  >
                    <Cube size={16} weight="bold" />
                    Clone & Open in 3D Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => cloneAndOpen(activeEntry, '2d')}
                    className="fc-transition flex w-full items-center justify-center gap-2 rounded-full border border-[#d5dae0] bg-white py-2.5 text-sm font-semibold text-[#111315] hover:bg-[#f6f7f8] active:scale-[0.98]"
                  >
                    <Square size={16} />
                    Edit in 2D Plan
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) return content;

  return (
    <div className="min-h-full bg-[#f6f7f8] px-6 py-8 lg:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5f6670] hover:text-[#111315]"
              >
                <ArrowLeft size={14} /> Back
              </button>
            )}
            <h1 className="text-3xl font-bold tracking-tight text-[#111315]">
              Community Blueprint Gallery
            </h1>
            <p className="mt-1 text-sm text-[#5f6670]">
              Explore residential and studio floor plans built in FloorCraft, inspect room schedules, and clone directly into your studio.
            </p>
          </div>
        </header>
        {content}
      </div>
    </div>
  );
};
