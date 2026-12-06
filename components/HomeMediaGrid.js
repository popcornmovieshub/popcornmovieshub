'use client';

import { useState } from 'react';
import Link from 'next/link';
import TrailerModal from './TrailerModal';

const resolvePoster = (item) => {
  const raw = item?.poster_url || item?.poster_path;
  if (!raw) return null;
  return raw.startsWith('http')
    ? raw
    : `https://image.tmdb.org/t/p/w500${raw.startsWith('/') ? '' : '/'}${raw}`;
};

function formatShortDate(isoDate) {
  if (!isoDate) return 'Soon';
  const d = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(d);
}

const getTypeLabel = (t) =>
  t === 'tv_show' ? 'TV Show' : t === 'series' || t === 'tv' ? 'Web Series' : 'Movie';

export default function HomeMediaGrid({
  items = [],
  isRanked = false,
  isUpcomingRow = false,
}) {
  const [activeTrailer, setActiveTrailer] = useState(null);
  const [loadingId, setLoadingId] = useState(null);

  if (!items || items.length === 0) return null;

  async function handleWatchTrailer(item) {
    setLoadingId(item.id || item.slug);
    try {
      const params = new URLSearchParams({
        slug: item.slug || '',
        title: item.title || '',
        year: String(item.release_year || ''),
        type: item.media_type === 'movie' ? 'movie' : 'tv',
        tmdbId: String(item.tmdb_id || ''),
      });
      const res = await fetch(`/api/trailer?${params.toString()}`);
      const data = res.ok ? await res.json() : {};
      setActiveTrailer({
        title: item.title,
        slug: item.slug,
        year: item.release_year,
        youtubeKey: data?.youtubeKey || null,
      });
    } catch {
      setActiveTrailer({
        title: item.title,
        slug: item.slug,
        year: item.release_year,
        youtubeKey: null,
      });
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <>
      <div
        className={
          isRanked
            ? 'grid grid-cols-2 gap-3 sm:gap-5 sm:grid-cols-3 lg:grid-cols-5'
            : 'grid grid-cols-2 gap-3 sm:gap-5 sm:grid-cols-3 lg:grid-cols-6'
        }
      >
        {items.map((item, idx) => {
          const poster = resolvePoster(item);
          const rank = idx + 1;
          const isLoading = loadingId === (item.id || item.slug);

          return (
            <div
              key={`${isRanked ? 'rank' : 'card'}-${item.id || item.slug}-${idx}`}
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.04] to-white/[0.01] p-2 sm:p-2.5 shadow-[0_8px_30px_rgba(0,0,0,0.45)] backdrop-blur-md hover:border-amber-400/75 hover:from-amber-500/[0.07] hover:to-white/[0.03] transition-all duration-300 sm:hover:-translate-y-1.5"
            >
              <div>
                <Link
                  href={`/title/${item.slug}`}
                  className="relative block aspect-[2/3] w-full overflow-hidden rounded-xl bg-zinc-900 ring-1 ring-white/10 group-hover:ring-amber-400/80 transition-all"
                >
                  {poster ? (
                    <img
                      src={poster}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-zinc-900 p-3 text-center text-xs text-zinc-400">
                      {item.title}
                    </div>
                  )}

                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />

                  {isRanked && (
                    <span className="absolute top-2 left-2 rounded-lg bg-gradient-to-r from-amber-300 to-amber-500 px-2.5 py-0.5 text-[11px] sm:text-xs font-black text-zinc-950 shadow-lg">
                      #{rank}
                    </span>
                  )}

                  {isUpcomingRow || item.isUpcoming ? (
                    <span className="absolute top-2 right-2 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-zinc-950 shadow-md">
                      {formatShortDate(item.release_date)}
                    </span>
                  ) : (
                    item.displayRating && (
                      <span className="absolute top-2 right-2 rounded-md border border-white/15 bg-black/80 px-2 py-0.5 text-[11px] sm:text-xs font-extrabold text-amber-400 backdrop-blur-md">
                        &#9733; {Number(item.displayRating).toFixed(1)}
                      </span>
                    )
                  )}
                </Link>

                <div className="mt-2.5 space-y-0.5 px-0.5">
                  <Link
                    href={`/title/${item.slug}`}
                    className="block text-xs sm:text-sm font-bold text-zinc-100 group-hover:text-amber-300 transition-colors line-clamp-1"
                  >
                    {item.title}
                  </Link>
                  <p className="text-[10px] sm:text-[11px] text-zinc-400 line-clamp-1">
                    {item.release_year || 'TBA'} &bull; {getTypeLabel(item.media_type)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleWatchTrailer(item)}
                disabled={isLoading}
                className="cursor-pointer mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] py-2 px-2.5 text-[11px] font-bold text-zinc-200 active:scale-95 hover:border-amber-400 hover:bg-amber-400 hover:text-zinc-950 transition-all duration-200"
              >
                <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
                <span className="truncate">{isLoading ? 'Loading...' : 'Watch Trailer'}</span>
              </button>
            </div>
          );
        })}
      </div>

      <TrailerModal trailer={activeTrailer} onClose={() => setActiveTrailer(null)} />
    </>
  );
}
