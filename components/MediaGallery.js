'use client';

import { useState } from 'react';

function toUrl(path, size = 'w780') {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return `https://image.tmdb.org/t/p/${size}${path.startsWith('/') ? '' : '/'}${path}`;
}

export default function MediaGallery({ title, backdrops = [], posters = [] }) {
  const [tab, setTab] = useState('all');
  const [showAll, setShowAll] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState(null);

  const cleanBackdrops = backdrops.filter(Boolean).map((p) => ({ path: p, type: 'still' }));
  const cleanPosters = posters.filter(Boolean).map((p) => ({ path: p, type: 'poster' }));
  const combined = [...cleanBackdrops, ...cleanPosters];

  if (combined.length === 0) return null;

  const activeItems =
    tab === 'stills' ? cleanBackdrops : tab === 'posters' ? cleanPosters : combined;
  const visibleItems = showAll ? activeItems : activeItems.slice(0, 8);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
          Photos &amp; Stills ({combined.length})
        </h2>

        <div className="flex flex-wrap gap-2">
          {[
            { key: 'all', label: `All (${combined.length})` },
            { key: 'stills', label: `Scene Stills (${cleanBackdrops.length})` },
            { key: 'posters', label: `Posters (${cleanPosters.length})` },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                setShowAll(false);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === t.key
                  ? 'bg-amber-400 text-black'
                  : 'border border-white/10 bg-zinc-900 text-zinc-300 hover:border-white/25'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4">
        {visibleItems.map((item, idx) => {
          const thumb = toUrl(item.path, 'w780');
          if (!thumb) return null;
          return (
            <button
              key={`${item.path}-${idx}`}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className="group relative overflow-hidden rounded-xl border border-white/10 bg-zinc-900 aspect-video focus:outline-none hover:border-amber-400/60"
            >
              <img
                src={thumb}
                alt={`${title} still ${idx + 1}`}
                loading="lazy"
                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/80 px-2 py-1 text-[10px] font-semibold text-white opacity-0 group-hover:opacity-100 transition-opacity">
                <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="15 3 21 3 21 9" />
                  <polyline points="9 21 3 21 3 15" />
                  <line x1="21" y1="3" x2="14" y2="10" />
                  <line x1="3" y1="21" x2="10" y2="14" />
                </svg>
                Expand
              </span>
            </button>
          );
        })}
      </div>

      {activeItems.length > 8 && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="rounded-lg border border-white/15 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-amber-400/60 hover:text-amber-400 transition-colors"
          >
            {showAll ? 'Show Fewer Photos' : `View All ${activeItems.length} HD Photos`}
          </button>
        </div>
      )}

      {lightboxIdx !== null && activeItems[lightboxIdx] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            aria-label="Close gallery"
            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-zinc-900 text-white hover:border-amber-400 hover:text-amber-400"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>

          {activeItems.length > 1 && (
            <button
              type="button"
              onClick={() =>
                setLightboxIdx((lightboxIdx - 1 + activeItems.length) % activeItems.length)
              }
              aria-label="Previous photo"
              className="absolute left-4 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-zinc-900 text-white hover:border-amber-400 hover:text-amber-400"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
          )}

          <div className="max-h-[85vh] max-w-5xl overflow-hidden rounded-xl border border-white/15">
            <img
              src={toUrl(activeItems[lightboxIdx].path, 'original')}
              alt={`${title} full resolution`}
              className="max-h-[85vh] w-auto object-contain"
            />
          </div>

          {activeItems.length > 1 && (
            <button
              type="button"
              onClick={() => setLightboxIdx((lightboxIdx + 1) % activeItems.length)}
              aria-label="Next photo"
              className="absolute right-4 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-zinc-900 text-white hover:border-amber-400 hover:text-amber-400"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
