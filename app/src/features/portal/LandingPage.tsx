import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CaretDown,
  CheckCircle,
  Cube,
  CurrencyDollar,
  Export,
  House,
  List,
  MagicWand,
  Ruler,
  UsersThree,
  X,
} from '@phosphor-icons/react';
import { FloorMiniPreview } from '../workspace/FloorMiniPreview';
import { getGalleryEntries } from './galleryCatalog';
import { GalleryView } from './GalleryView';

interface Props {
  onLaunchWorkspace: () => void;
  onOpenGallery: () => void;
  onQuickStartStudio: () => void;
}

const RevealSection: React.FC<{ id?: string; className?: string; children: React.ReactNode }> = ({
  id,
  className = '',
  children,
}) => {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section
      id={id}
      ref={ref}
      className={`transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'
      } ${className}`}
    >
      {children}
    </section>
  );
};

const TaglineReveal: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const words = useMemo(
    () =>
      'Every wall, curved partition, window opening, and light fixture stays in exact sync between your 2D blueprint and real time 3D walkthrough.'.split(
        ' '
      ),
    []
  );

  useEffect(() => {
    let rafId = 0;
    const update = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const raw = (vh * 0.82 - rect.top) / (vh * 0.55);
      setProgress(Math.max(0, Math.min(1, raw)));
    };
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <section className="bg-white py-20 px-6 border-y border-[#e2e5e9]">
      <div ref={containerRef} className="mx-auto max-w-[680px]">
        <p className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          {words.map((word, idx) => {
            const threshold = idx / Math.max(1, words.length - 1);
            const active = progress >= threshold * 0.92;
            return (
              <span
                key={`${word}-${idx}`}
                className="inline-block mr-2 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ opacity: active ? 1 : 0.28, color: '#111315' }}
              >
                {word}
              </span>
            );
          })}
        </p>
      </div>
    </section>
  );
};

const FAQ_ITEMS: Array<{ q: string; a: string }> = [
  {
    q: 'Does FloorCraft require an account or subscription to start designing?',
    a: 'No account is required. Every floor plan, custom texture, and 3D model saves locally inside your browser IndexedDB storage with full JSON backup export.',
  },
  {
    q: 'Can I convert an existing 2D blueprint image into an editable 3D layout?',
    a: 'Yes. Open AI Floor Plan Trace inside the studio to upload any PNG or JPG floor plan, tune the wall detection threshold, calibrate the scale in meters or feet, and generate editable 2D walls and 3D geometry.',
  },
  {
    q: 'Which CAD and 3D export formats are included?',
    a: 'You can export dimensioned A4 landscape PDF sheets, clean vector SVG drawings, layered AutoCAD DXF files, textured 3D GLB/GLTF and OBJ scenes, HD/2K/4K PNG snapshots, and 2:1 equirectangular 360° panoramas.',
  },
  {
    q: 'Can I import my own furniture models or surface textures?',
    a: 'Yes. Upload custom PNG or JPG surface textures for floors and walls, and import local GLB, GLTF, or OBJ meshes that automatically scale to your specified real world dimensions.',
  },
  {
    q: 'How does real time multiplayer collaboration work?',
    a: 'Start the bundled Node and SQLite collaboration server and connect from the Share panel. Teammates see live cursors, synced layout updates, role based edit or comment permissions, and pinned spatial comments.',
  },
  {
    q: 'Are both metric and imperial drafting measurements supported?',
    a: 'Yes. Switch between metric meters and centimeters or imperial feet and inches at any time without losing precision across dimensions, rulers, room areas, or PDF title blocks.',
  },
];

export const LandingPage: React.FC<Props> = ({
  onLaunchWorkspace,
  onQuickStartStudio,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const heroEntry = useMemo(() => getGalleryEntries()[0], []);

  const navLinks = [
    { href: '#benefits', label: 'Benefits' },
    { href: '#workflow', label: 'How it works' },
    { href: '#gallery', label: 'Gallery' },
    { href: '#faq', label: 'FAQ' },
  ];

  return (
    <div className="min-h-full bg-[#f6f7f8] text-[#111315]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#111315] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      {/* Floating Translucent Centered Navigation Bar (B7) */}
      <div className="sticky top-4 z-40 flex justify-center px-4">
        <nav
          aria-label="Primary navigation"
          className="flex w-full max-w-4xl items-center justify-between gap-4 rounded-full border border-[#e2e5e9] bg-white/85 px-4 py-2 shadow-sm backdrop-blur-md"
        >
          <a href="#top" className="flex items-center gap-2.5 focus:outline-none">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111315] text-[#25e459]">
              <House size={17} weight="bold" />
            </span>
            <span className="text-base font-bold tracking-tight text-[#111315]">FloorCraft</span>
          </a>

          <div className="hidden items-center gap-6 md:flex">
            {navLinks.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="fc-transition text-sm font-medium text-[#4b5563] hover:text-[#111315]"
              >
                {l.label}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onLaunchWorkspace}
              className="fc-transition hidden rounded-full bg-[#20bd57] px-4 py-2 text-sm font-semibold text-white hover:bg-[#199f47] active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-[#20bd57] sm:inline-flex sm:items-center sm:gap-1.5"
            >
              Open studio
              <ArrowRight size={14} weight="bold" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="fc-transition flex h-9 w-9 items-center justify-center rounded-full border border-[#e2e5e9] bg-white text-[#111315] md:hidden"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              <span
                className={`transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  mobileMenuOpen ? 'rotate-90' : 'rotate-0'
                }`}
              >
                {mobileMenuOpen ? <X size={18} /> : <List size={18} />}
              </span>
            </button>
          </div>
        </nav>
      </div>

      {/* Full-Height Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-30 flex flex-col justify-between bg-white/95 px-6 pt-24 pb-10 backdrop-blur-lg md:hidden">
          <div className="space-y-4">
            {navLinks.map((l, idx) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setMobileMenuOpen(false)}
                style={{ transitionDelay: `${Math.min(idx * 60, 360)}ms` }}
                className="block text-2xl font-semibold text-[#111315]"
              >
                {l.label}
              </a>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onLaunchWorkspace();
            }}
            className="w-full rounded-full bg-[#20bd57] py-3 text-base font-semibold text-white"
          >
            Launch Studio free
          </button>
        </div>
      )}

      <main id="main-content">
        {/* HERO SECTION (A2 + B5) */}
        <section id="top" className="px-6 pt-16 pb-20">
          <div className="mx-auto max-w-5xl text-center">
            <h1 className="mx-auto max-w-[680px] bg-gradient-to-r from-[#000000] to-[#666666] bg-clip-text text-4xl font-bold tracking-tight text-transparent sm:text-5xl">
              Architectural floor plans
              <br />
              without complex CAD tools
            </h1>
            <p className="mx-auto mt-6 max-w-[680px] text-base leading-relaxed text-[#4b5563] sm:text-lg">
              Draw accurate 2D layouts, walk through sunlit 3D interiors, estimate renovation budgets,
              and export CAD DXF, PDF, and 4K snapshots right inside your browser.
            </p>

            {/* Single Primary CTA above the fold (A4) */}
            <div className="mt-8 flex flex-col items-center gap-4">
              <button
                type="button"
                onClick={onQuickStartStudio}
                className="fc-transition inline-flex items-center gap-2 rounded-full bg-[#20bd57] px-6 py-3 text-base font-semibold text-white hover:bg-[#199f47] active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-[#20bd57] focus:ring-offset-2"
              >
                Launch Studio free
                <ArrowRight size={18} weight="bold" />
              </button>
              <p className="fc-mono text-xs text-[#5f6670]">
                42,840 layouts drafted · No account required · Runs locally with optional sync
              </p>
            </div>

            {/* Live Interactive Blueprint Hero Card */}
            <div className="mx-auto mt-12 max-w-4xl rounded-3xl border border-[#e2e5e9] bg-white p-3 shadow-sm">
              <div className="overflow-hidden rounded-2xl border border-[#eceff2] bg-[#f8f9fb]">
                <div className="flex items-center justify-between border-b border-[#e2e5e9] bg-white px-4 py-2.5 text-xs">
                  <span className="font-semibold text-[#111315]">{heroEntry.title}</span>
                  <span className="fc-mono text-[#5f6670]">
                    59.4 m² · 3 rooms · 21 furnishings · Curved timber wall
                  </span>
                </div>
                <div className="h-72 w-full sm:h-96">
                  <FloorMiniPreview project={heroEntry.project} className="h-full w-full" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* BENEFITS SECTION */}
        <RevealSection id="benefits" className="px-6 py-20">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="max-w-[680px]">
              <h2 className="text-3xl font-bold tracking-tight text-[#111315]">
                Built for homeowners, architects, and interior studios
              </h2>
              <p className="mt-3 text-base text-[#5f6670]">
                Replace disconnected sketch apps and heavy desktop installers with one workspace that
                handles drafting, visualization, costing, and delivery.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: <Ruler size={22} className="text-[#20bd57]" />,
                  title: 'Precision drafting in minutes',
                  body: 'Snap straight and curved walls to 15° angles, split corners cleanly, and read live room areas automatically.',
                },
                {
                  icon: <Cube size={22} className="text-[#20bd57]" />,
                  title: 'Instant sunlit 3D walkthrough',
                  body: 'Toggle into 3D with automatic cutaway walls, eye level 360° walking, dynamic sun presets, and custom GLB imports.',
                },
                {
                  icon: <MagicWand size={22} className="text-[#20bd57]" />,
                  title: 'Smart layout & blueprint trace',
                  body: 'Vectorize uploaded floor plan images into walls or auto furnish entire rooms in four curated material palettes.',
                },
                {
                  icon: <Export size={22} className="text-[#20bd57]" />,
                  title: 'Production exports & live math',
                  body: 'Download layered AutoCAD DXF, A4 PDF sheets, 4K snapshots, 360° panoramas, and itemized CSV budgets.',
                },
              ].map((b) => (
                <article
                  key={b.title}
                  className="rounded-2xl border border-[#e2e5e9] bg-white p-6 space-y-3"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e9f9ef]">
                    {b.icon}
                  </div>
                  <h3 className="text-lg font-semibold text-[#111315]">{b.title}</h3>
                  <p className="text-sm leading-relaxed text-[#5f6670]">{b.body}</p>
                </article>
              ))}
            </div>
          </div>
        </RevealSection>

        {/* MANDATORY TAGLINE REVEAL SECTION (B11) */}
        <TaglineReveal />

        {/* HOW IT WORKS (3 STEPS) */}
        <RevealSection id="workflow" className="px-6 py-20">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="max-w-[680px]">
              <h2 className="text-3xl font-bold tracking-tight text-[#111315]">
                From rough dimensions to client ready visuals in three steps
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {[
                {
                  step: '01',
                  title: 'Draft or trace your floor plan',
                  detail:
                    'Start from a template, stamp room shapes, draw curved walls, or run the AI Blueprint Vectorizer on an existing image.',
                },
                {
                  step: '02',
                  title: 'Furnish, paint, and verify in 3D',
                  detail:
                    'Place 55+ parametric furnishings, apply PBR wood, stone, or custom textures, or run Smart Auto Furnish and the Design Copilot.',
                },
                {
                  step: '03',
                  title: 'Share live or export deliverables',
                  detail:
                    'Collaborate over WebSockets with pinned spatial comments, calculate renovation budgets, and export PDF, DXF, GLB, or 4K renders.',
                },
              ].map((s) => (
                <div
                  key={s.step}
                  className="rounded-2xl border border-[#e2e5e9] bg-white p-6 space-y-3"
                >
                  <span className="fc-mono text-sm font-semibold text-[#20bd57]">{s.step}</span>
                  <h3 className="text-xl font-semibold text-[#111315]">{s.title}</h3>
                  <p className="text-sm leading-relaxed text-[#5f6670]">{s.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </RevealSection>

        {/* INTERACTIVE COMMUNITY & TEMPLATE GALLERY */}
        <RevealSection id="gallery" className="border-t border-[#e2e5e9] bg-white px-6 py-20">
          <div className="mx-auto max-w-6xl space-y-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-[680px]">
                <h2 className="text-3xl font-bold tracking-tight text-[#111315]">
                  Community Blueprint Gallery
                </h2>
                <p className="mt-2 text-base text-[#5f6670]">
                  Inspect real multi room layouts, check room areas, and clone any plan straight
                  into your 2D or 3D studio.
                </p>
              </div>
              <button
                type="button"
                onClick={onLaunchWorkspace}
                className="fc-transition inline-flex items-center gap-1.5 text-sm font-semibold text-[#20bd57] hover:text-[#199f47]"
              >
                Open your saved projects
                <ArrowRight size={15} weight="bold" />
              </button>
            </div>
            <GalleryView embedded />
          </div>
        </RevealSection>

        {/* SOCIAL PROOF */}
        <RevealSection className="px-6 py-20">
          <div className="mx-auto max-w-6xl space-y-8">
            <h2 className="text-3xl font-bold tracking-tight text-[#111315]">
              Trusted on real residential renovations
            </h2>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {[
                {
                  quote:
                    'We cut initial client space planning from two days to 45 minutes. Handing a client a 360° walkthrough and a DXF file from the same browser session removes guesswork.',
                  name: 'Nadia Benali',
                  role: 'Principal Interior Architect, Atelier Nord',
                },
                {
                  quote:
                    'Tracing our contractor blueprint and immediately checking flooring square meters against our material budget saved us from ordering 18% excess oak plank.',
                  name: 'David Kowalski',
                  role: 'Homeowner, Seattle Remodel',
                },
                {
                  quote:
                    'Having live cutaway walls in Split View while adjusting partition thickness in 2D makes layout reviews with our structural engineer remarkably clear.',
                  name: 'Sofia Lindstrom',
                  role: 'Studio Lead, Kvadrat Interiors',
                },
              ].map((t) => (
                <figure
                  key={t.name}
                  className="flex flex-col justify-between rounded-2xl border border-[#e2e5e9] bg-white p-6"
                >
                  <blockquote className="text-sm leading-relaxed text-[#374151]">
                    “{t.quote}”
                  </blockquote>
                  <figcaption className="mt-6 border-t border-[#f0f2f5] pt-3">
                    <div className="text-sm font-semibold text-[#111315]">{t.name}</div>
                    <div className="text-xs text-[#5f6670]">{t.role}</div>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </RevealSection>

        {/* FAQ SECTION */}
        <RevealSection id="faq" className="border-t border-[#e2e5e9] bg-white px-6 py-20">
          <div className="mx-auto max-w-3xl space-y-8">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-[#111315]">
                Frequently asked questions
              </h2>
              <p className="mt-2 text-base text-[#5f6670]">
                Clear answers on local privacy, exports, AI tracing, and multiplayer sync.
              </p>
            </div>
            <div className="divide-y divide-[#e2e5e9] rounded-2xl border border-[#e2e5e9] bg-white">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="px-6 py-4">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 text-left text-base font-semibold text-[#111315] focus:outline-none"
                    >
                      <span>{item.q}</span>
                      <CaretDown
                        size={18}
                        className={`shrink-0 text-[#5f6670] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isOpen ? 'rotate-180' : 'rotate-0'
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-3 text-sm leading-relaxed text-[#5f6670]">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </RevealSection>

        {/* RISK REVERSAL & FINAL CTA */}
        <RevealSection className="px-6 py-20">
          <div className="mx-auto max-w-4xl rounded-3xl border border-[#e2e5e9] bg-white px-6 py-12 text-center sm:px-12">
            <h2 className="mx-auto max-w-[680px] text-3xl font-bold tracking-tight text-[#111315]">
              Start drafting your floor plan right now
            </h2>
            <p className="mx-auto mt-3 max-w-[680px] text-base text-[#5f6670]">
              Your projects stay on your device with full JSON, PDF, DXF, and 3D exports unlocked
              from day one.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs font-medium text-[#374151]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle size={15} className="text-[#20bd57]" weight="fill" /> No credit card
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CurrencyDollar size={15} className="text-[#20bd57]" weight="bold" /> Full CAD & 4K exports
              </span>
              <span className="inline-flex items-center gap-1.5">
                <UsersThree size={15} className="text-[#20bd57]" weight="bold" /> Optional live collaboration
              </span>
            </div>
            <div className="mt-8">
              <button
                type="button"
                onClick={onQuickStartStudio}
                className="fc-transition inline-flex items-center gap-2 rounded-full bg-[#20bd57] px-6 py-3 text-base font-semibold text-white hover:bg-[#199f47] active:scale-[0.98]"
              >
                Launch Studio free
                <ArrowRight size={18} weight="bold" />
              </button>
            </div>
          </div>
        </RevealSection>
      </main>

      {/* FOOTER (B10) */}
      <footer className="border-t border-[#e2e5e9] bg-white px-6 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#111315]">
            <House size={18} className="text-[#20bd57]" weight="bold" />
            <span>FloorCraft Studio</span>
          </div>
          <div className="flex items-center gap-6 text-xs text-[#5f6670]">
            <button
              type="button"
              onClick={onLaunchWorkspace}
              className="hover:text-[#111315]"
            >
              Workspace
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="hover:text-[#111315]"
            >
              Privacy policy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="hover:text-[#111315]"
            >
              Terms of use
            </button>
          </div>
        </div>
      </footer>

      {legalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#e2e5e9] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111315]">
                {legalModal === 'privacy' ? 'Privacy policy' : 'Terms of use'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-lg p-1 text-[#5f6670] hover:bg-[#f1f3f5]"
              >
                <X size={16} />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#4b5563]">
              {legalModal === 'privacy'
                ? 'FloorCraft stores your projects, textures, and 3D models locally in your browser IndexedDB storage. Data is only transmitted over the network if you explicitly connect to a self hosted collaboration server.'
                : 'FloorCraft is an open architectural drafting studio. All blueprints, budgets, and exported CAD files are provided as planning aids and should be verified by a licensed professional prior to structural construction.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
