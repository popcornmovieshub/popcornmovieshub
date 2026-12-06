'use client';

import { useState } from 'react';
import Link from 'next/link';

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
  t === 'tv_show' ? 'TV Show' : t === 'series' || t === 'tv' ? 'Series' : 'Movie';

function extractYoutubeKey(rawVal) {
  if (!rawVal) return null;
  const str = String(rawVal).trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;
  const m = str.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

export default function HomeMediaGrid({
  items = [],
  isRanked = false,
  isUpcomingRow = false,
}) {
  const [activeTrailer, setActiveTrailer] = useState(null);
  const [loadingId, setLoadingId] = useState(null);

  if (!items || items.length === 0) return null;

  async function handleWatchTrailer(item) {
    const existingKey = extractYoutubeKey(
      item.trailerKey || item.trailer_key || item.trailer_url || item.youtube_id
    );
    if (existingKey) {
      setActiveTrailer({
        title: item.title,
        slug: item.slug,
        youtubeKey: existingKey,
      });
      return;
    }

    const apiKey = process.env.NEXT_PUBLIC_TMDB_API_KEY || '';
    const tid = item.tmdb_id || item.id;

    if (apiKey && tid) {
      setLoadingId(item.id);
      try {
        const mediaSegment = item.media_type === 'movie' ? 'movie' : 'tv';
        const isBearer = String(apiKey).length > 45;
        const baseUrl = `https://api.themoviedb.org/3/${mediaSegment}/${tid}/videos?language=en-US`;
        const finalUrl = isBearer ? baseUrl : `${baseUrl}&api_key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(finalUrl, {
          headers: isBearer ? { Authorization: `Bearer ${apiKey}` } : {},
        });
        if (res.ok) {
          const data = await res.json();
          const results = data?.results || [];
          const ytVid =
            results.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
            results.find((v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser')) ||
            results.find((v) => v.site === 'YouTube');

          if (ytVid?.key) {
            setLoadingId(null);
            setActiveTrailer({
              title: item.title,
              slug: item.slug,
              youtubeKey: ytVid.key,
            });
            return;
          }
        }
      } catch {}
      setLoadingId(null);
    }

    setActiveTrailer({
      title: item.title,
      slug: item.slug,
      searchQuery: `${item.title} ${item.release_year || ''} official trailer`.trim(),
    });
  }

  const getEmbedUrl = (modalItem) => {
    if (modalItem.youtubeKey) {
      return `https://www.youtube.com/embed/${modalItem.youtubeKey}?autoplay=1&rel=0`;
    }
    const q = encodeURIComponent(modalItem.searchQuery || `${modalItem.title} official trailer`);
    return `https://www.youtube.com/embed?listType=search&list=${q}&autoplay=1`;
  };

  return (
    <>
      <div
        className={
          isRanked
            ? 'grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3 lg:grid-cols-5'
            : 'grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3 lg:grid-cols-6'
        }
      >
        {items.map((item, idx) => {
          const poster = resolvePoster(item);
          const rank = idx + 1;
          const isLoading = loadingId === item.id;

          return (
            <div
              key={`${isRanked ? 'rank' : 'card'}-${item.id}`}
              className="group flex flex-col justify-between rounded-xl sm:rounded-2xl border border-white/[0.08] bg-white/[0.02] p-2 sm:p-2.5 hover:border-amber-400/70 hover:bg-white/[0.05] hover:shadow-xl hover:shadow-amber-500/15 transition-all duration-300 sm:hover:-translate-y-1.5"
            >
              <div>
                <Link
                  href={`/title/${item.slug}`}
                  className="relative block aspect-[2/3] w-full overflow-hidden rounded-lg sm:rounded-xl bg-zinc-900 ring-1 ring-white/10 group-hover:ring-amber-400/75 transition-all"
                >
                  {poster ? (
                    <img
                      src={poster}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-950 p-2 text-center text-[11px] text-zinc-400">
                      {item.title}
                    </div>
                  )}

                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/80 to-transparent" />

                  {isRanked && (
                    <span className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 rounded-md sm:rounded-lg bg-amber-400 px-2 py-0.5 text-[10px] sm:text-xs font-black text-zinc-950 shadow-md">
                      #{rank}
                    </span>
                  )}

                  {isUpcomingRow || item.isUpcoming ? (
                    <span className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 rounded-md bg-amber-400 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-extrabold text-zinc-950 shadow-md">
                      {formatShortDate(item.release_date)}
                    </span>
                  ) : (
                    item.displayRating && (
                      <span className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 rounded-md border border-white/15 bg-black/80 px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-xs font-extrabold text-amber-400 backdrop-blur-md">
                        &#9733; {item.displayRating.toFixed(1)}
                      </span>
                    )
                  )}
                </Link>

                <div className="mt-2 space-y-0.5 px-0.5">
                  <Link
                    href={`/title/${item.slug}`}
                    className="block text-xs sm:text-sm font-bold text-zinc-100 group-hover:text-amber-400 transition-colors line-clamp-1"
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
                className="cursor-pointer mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg sm:rounded-xl border border-white/10 bg-white/[0.04] py-2 px-2 text-[11px] font-bold text-zinc-200 active:scale-95 hover:border-amber-400 hover:bg-amber-400 hover:text-zinc-950 transition-all duration-200"
              >
                <svg className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
                <span className="truncate">{isLoading ? 'Loading...' : 'Watch Trailer'}</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Mobile-Responsive Fullscreen-Safe Trailer Modal */}
      {activeTrailer && (
        <div
          onClick={() => setActiveTrailer(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-3 sm:p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl overflow-hidden rounded-xl sm:rounded-2xl border border-white/15 bg-zinc-950 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5 sm:px-4 sm:py-3">
              <h3 className="text-xs sm:text-base font-bold text-white line-clamp-1">
                {activeTrailer.title} — Trailer
              </h3>
              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                <Link
                  href={`/title/${activeTrailer.slug}`}
                  className="text-[11px] sm:text-xs font-bold text-amber-400 hover:underline"
                >
                  Details &rarr;
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveTrailer(null)}
                  className="cursor-pointer rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[11px] sm:text-xs font-bold text-zinc-100 hover:bg-white/20"
                >
                  ✕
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
    </>
  );
}
