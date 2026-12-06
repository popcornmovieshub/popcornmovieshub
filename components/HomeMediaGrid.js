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
  if (!isoDate) return 'Coming Soon';
  const d = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

const getTypeLabel = (t) =>
  t === 'tv_show' ? 'TV Show' : t === 'series' || t === 'tv' ? 'Web Series' : 'Movie';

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
    // 1. Check if item already carries a YouTube key/URL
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

    // 2. Otherwise fetch live trailer key from TMDB on click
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

    // 3. Fallback: YouTube search embed for this exact title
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
            ? 'grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5'
            : 'grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-6'
        }
      >
        {items.map((item, idx) => {
          const poster = resolvePoster(item);
          const rank = idx + 1;
          const isLoading = loadingId === item.id;

          return (
            <div
              key={`${isRanked ? 'rank' : 'card'}-${item.id}`}
              className="group flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-white/[0.02] p-2.5 hover:border-amber-400/70 hover:bg-white/[0.05] hover:shadow-2xl hover:shadow-amber-500/15 transition-all duration-300 hover:-translate-y-1.5"
            >
              <div>
                {/* Poster Link */}
                <Link
                  href={`/title/${item.slug}`}
                  className="relative block aspect-[2/3] w-full overflow-hidden rounded-xl bg-zinc-900 ring-1 ring-white/10 group-hover:ring-amber-400/75 transition-all"
                >
                  {poster ? (
                    <img
                      src={poster}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-950 p-3 text-center text-xs text-zinc-400">
                      {item.title}
                    </div>
                  )}

                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 to-transparent" />

                  {isRanked && (
                    <span className="absolute top-2 left-2 rounded-lg bg-amber-400 px-2.5 py-0.5 text-xs font-black text-zinc-950 shadow-md">
                      #{rank}
                    </span>
                  )}

                  {isUpcomingRow || item.isUpcoming ? (
                    <span className="absolute top-2 right-2 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-zinc-950 shadow-md">
                      {formatShortDate(item.release_date)}
                    </span>
                  ) : (
                    item.displayRating && (
                      <span className="absolute top-2 right-2 rounded-md border border-white/15 bg-black/80 px-2 py-0.5 text-xs font-extrabold text-amber-400 backdrop-blur-md">
                        &#9733; {item.displayRating.toFixed(1)}
                      </span>
                    )
                  )}
                </Link>

                {/* Title & Year */}
                <div className="mt-2.5 space-y-0.5 px-0.5">
                  <Link
                    href={`/title/${item.slug}`}
                    className="block text-xs sm:text-sm font-bold text-zinc-100 group-hover:text-amber-400 transition-colors line-clamp-1"
                  >
                    {item.title}
                  </Link>
                  <p className="text-[11px] text-zinc-400 line-clamp-1">
                    {item.release_year || 'TBA'} &bull; {getTypeLabel(item.media_type)}
                  </p>
                </div>
              </div>

              {/* Watch Trailer CTA Button Under Every Card */}
              <button
                type="button"
                onClick={() => handleWatchTrailer(item)}
                disabled={isLoading}
                className="cursor-pointer mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] py-2 px-2.5 text-[11px] font-bold text-zinc-200 hover:border-amber-400 hover:bg-amber-400 hover:text-zinc-950 transition-all duration-200"
              >
                <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
                <span>{isLoading ? 'Loading...' : 'Watch Trailer'}</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Inline YouTube Trailer Modal */}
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
              <h3 className="text-sm sm:text-base font-bold text-white line-clamp-1">
                {activeTrailer.title} — Official Trailer
              </h3>
              <div className="flex items-center gap-3">
                <Link
                  href={`/title/${activeTrailer.slug}`}
                  className="text-xs font-bold text-amber-400 hover:underline"
                >
                  Full Details &rarr;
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
    </>
  );
}
