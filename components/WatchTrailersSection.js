'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function WatchTrailersSection({ trailers = [] }) {
  const [activeTrailer, setActiveTrailer] = useState(null);

  if (!trailers || trailers.length === 0) return null;

  const getEmbedUrl = (item) => {
    if (item.youtubeKey) {
      return `https://www.youtube.com/embed/${item.youtubeKey}?autoplay=1&rel=0`;
    }
    const q = encodeURIComponent(item.searchQuery || `${item.title} official trailer`);
    return `https://www.youtube.com/embed?listType=search&list=${q}&autoplay=1`;
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
              Watch Latest Trailers
            </h2>
            <span className="rounded-md border border-red-500/30 bg-red-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-red-400">
              HD Promos
            </span>
          </div>
          <p className="mt-1 pl-4 text-xs text-zinc-400">
            Official trailers &amp; teasers for trending movies and web series
          </p>
        </div>

        <Link href="/upcoming" className="text-xs font-extrabold text-amber-400 hover:underline">
          Upcoming Releases &rarr;
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {trailers.slice(0, 4).map((item) => {
          const thumb =
            item.backdropUrl ||
            (item.youtubeKey ? `https://i.ytimg.com/vi/${item.youtubeKey}/hqdefault.jpg` : null);

          return (
            <div
              key={`trailer-${item.id}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.02] hover:border-amber-400/70 hover:bg-white/[0.05] hover:shadow-2xl hover:shadow-amber-500/15 transition-all duration-300 hover:-translate-y-1.5"
            >
              <button
                type="button"
                onClick={() => setActiveTrailer(item)}
                className="cursor-pointer relative aspect-video w-full overflow-hidden bg-zinc-900 text-left"
              >
                {thumb && (
                  <img
                    src={thumb}
                    alt={`${item.title} Official Trailer`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-400 text-zinc-950 shadow-xl shadow-black/60 ring-4 ring-black/30 transition-transform duration-300 group-hover:scale-110">
                    <svg className="h-5 w-5 translate-x-0.5" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                  </span>
                </div>

                <span className="absolute top-2.5 left-2.5 rounded-md border border-white/15 bg-black/75 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-zinc-200 backdrop-blur-md">
                  {item.videoType || 'Trailer'}
                </span>

                {item.rating && (
                  <span className="absolute top-2.5 right-2.5 rounded-md border border-white/15 bg-black/75 px-2 py-0.5 text-xs font-extrabold text-amber-400 backdrop-blur-md">
                    &#9733; {item.rating}
                  </span>
                )}
              </button>

              <div className="flex flex-1 items-center justify-between gap-2 p-3.5">
                <div className="min-w-0">
                  <Link
                    href={`/title/${item.slug}`}
                    className="block text-sm font-bold text-white hover:text-amber-400 transition-colors line-clamp-1"
                  >
                    {item.title}
                  </Link>
                  <p className="mt-0.5 text-[11px] text-zinc-400 line-clamp-1">
                    {item.year || '2026'} &bull; {item.mediaLabel}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTrailer(item)}
                  className="cursor-pointer shrink-0 rounded-lg border border-amber-400/40 bg-amber-400/10 px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-amber-400 hover:text-zinc-950 transition-colors"
                >
                  Watch
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {activeTrailer && (
        <div
          onClick={() => setActiveTrailer(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-zinc-950 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-white line-clamp-1">
                  {activeTrailer.title} — {activeTrailer.videoType || 'Official Trailer'}
                </h3>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  href={`/title/${activeTrailer.slug}`}
                  className="text-xs font-bold text-amber-400 hover:underline"
                >
                  Open Title Page &rarr;
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveTrailer(null)}
                  className="cursor-pointer rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-zinc-200 hover:bg-white/15"
                >
                  ✕ Close
                </button>
              </div>
            </div>

            <div className="relative aspect-video w-full bg-black">
              <iframe
                src={getEmbedUrl(activeTrailer)}
                title={activeTrailer.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
