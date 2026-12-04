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
        <h2 className="text-xl sm:text-2xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
          {title} Photos &amp; Gallery ({combined.length})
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
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                tab === t.key
                  ? 'bg-amber-400 text-black'
                  : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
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
              className="group relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 aspect-video focus:outline-none hover:border-amber-400/70"
            >
              <img
                src={thumb}
                alt={`${title} gallery ${idx + 1}`}
                loading="lazy"
                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <span className="absolute bottom-2 right-2 rounded-md bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white opacity-0 group-hover:opacity-100 transition-opacity">
                HD View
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
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-bold text-amber-400 hover:border-amber-400"
          >
            {showAll ? 'Show Less Photos' : `View All ${activeItems.length} HD Photos`}
          </button>
        </div>
      )}

      {lightboxIdx !== null && activeItems[lightboxIdx] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4">
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            aria-label="Close gallery"
            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-amber-400 text-lg font-black text-black"
          >
            ✕
          </button>

          {activeItems.length > 1 && (
            <button
              type="button"
              onClick={() =>
                setLightboxIdx((lightboxIdx - 1 + activeItems.length) % activeItems.length)
              }
              className="absolute left-4 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-zinc-800 text-2xl font-bold text-white hover:bg-amber-400 hover:text-black"
            >
              ‹
            </button>
          )}

          <div className="max-h-[85vh] max-w-5xl overflow-hidden rounded-2xl border border-zinc-700">
            <img
              src={toUrl(activeItems[lightboxIdx].path, 'original')}
              alt={`${title} full view`}
              className="max-h-[85vh] w-auto object-contain"
            />
          </div>

          {activeItems.length > 1 && (
            <button
              type="button"
              onClick={() => setLightboxIdx((lightboxIdx + 1) % activeItems.length)}
              className="absolute right-4 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-zinc-800 text-2xl font-bold text-white hover:bg-amber-400 hover:text-black"
            >
              ›
            </button>
          )}
        </div>
      )}
    </section>
  );
}
