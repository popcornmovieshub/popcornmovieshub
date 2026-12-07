'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

function swapTmdbSize(url, size) {
  return url.replace(/\/t\/p\/(original|w1280|w780|w500|w342|w185)\//, `/t/p/${size}/`);
}

function resolvePoster(item, size = 'w342') {
  const raw = item?.poster_url || item?.poster_path;
  if (!raw) return null;
  if (raw.startsWith('http')) return swapTmdbSize(raw, size);
  return `https://image.tmdb.org/t/p/${size}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function resolveBackdrop(item) {
  const raw = item?.backdrop_path || item?.poster_url || item?.poster_path;
  if (!raw) return null;
  if (raw.startsWith('http')) return swapTmdbSize(raw, 'w780');
  return `https://image.tmdb.org/t/p/w780${raw.startsWith('/') ? '' : '/'}${raw}`;
}

export default function HeroSlider({ slides = [] }) {
  const safeSlides = Array.isArray(slides) ? slides.slice(0, 6) : [];
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (safeSlides.length <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % safeSlides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [safeSlides.length, isPaused]);

  if (safeSlides.length === 0) return null;

  const current = safeSlides[activeIndex] || safeSlides[0];
  const heroBackdrop = resolveBackdrop(current);
  const heroPoster = resolvePoster(current, 'w342');

  const upNextItems = Array.from(
    { length: Math.min(3, Math.max(0, safeSlides.length - 1)) },
    (_, i) => {
      const idx = (activeIndex + 1 + i) % safeSlides.length;
      return { item: safeSlides[idx], slideIdx: idx };
    }
  );

  function goPrev() {
    setActiveIndex((prev) => (prev - 1 + safeSlides.length) % safeSlides.length);
  }

  function goNext() {
    setActiveIndex((prev) => (prev + 1) % safeSlides.length);
  }

  return (
    <section
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="grid grid-cols-1 gap-6 lg:grid-cols-12"
    >
      {/* Left Main Interactive Hero Slider */}
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 lg:col-span-8 min-h-[360px] sm:min-h-[430px] flex flex-col justify-end">
        {heroBackdrop && (
          <img
            src={heroBackdrop}
            alt={current.title}
            fetchPriority={activeIndex === 0 ? 'high' : 'auto'}
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover opacity-55 transition-all duration-500"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/75 to-black/15" />

        {safeSlides.length > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="absolute left-3 top-1/2 z-20 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-black/70 text-white backdrop-blur-sm hover:border-amber-400 hover:bg-amber-400 hover:text-black transition-all shadow-lg"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        )}

        {safeSlides.length > 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="absolute right-3 top-1/2 z-20 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-black/70 text-white backdrop-blur-sm hover:border-amber-400 hover:bg-amber-400 hover:text-black transition-all shadow-lg"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        )}

        <div className="relative z-10 flex w-full items-end gap-4 sm:gap-6 px-14 sm:px-16 py-6 sm:py-8">
          {heroPoster && (
            <Link href={`/title/${current.slug}`} className="hidden sm:block shrink-0">
              <img
                src={heroPoster}
                alt={current.title}
                decoding="async"
                className="h-44 w-30 rounded-xl border border-white/20 object-cover shadow-2xl hover:border-amber-400 transition-colors"
              />
            </Link>
          )}

          <div className="space-y-3 max-w-2xl flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-amber-400 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-black">
                Trending Now
              </span>
              {current.displayRating && (
                <span className="rounded-md bg-black/80 border border-white/15 px-2.5 py-0.5 text-xs font-bold text-amber-400">
                  ★ {current.displayRating.toFixed(1)} {current.ratingSource}
                </span>
              )}
              <span className="text-xs font-semibold text-zinc-300">
                {current.release_year || ''} •{' '}
                {current.media_type === 'tv' || current.media_type === 'series' ? 'Web Series' : 'Movie'}
              </span>
            </div>

            <Link href={`/title/${current.slug}`} className="block">
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white hover:text-amber-400 transition-colors line-clamp-2">
                {current.title}
              </h1>
            </Link>

            {current.genres?.length > 0 && (
              <p className="text-xs text-zinc-300">
                {current.genres.slice(0, 3).join(' • ')}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={`/title/${current.slug}`}
                  className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-black hover:bg-amber-300 transition-colors"
                >
                  View Details &amp; Where to Watch
                </Link>
                <Link
                  href="/browse"
                  className="rounded-xl border border-white/20 bg-black/60 px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:border-amber-400 transition-colors"
                >
                  Explore All Titles
                </Link>
              </div>

              {safeSlides.length > 1 && (
                <div className="flex items-center gap-1.5">
                  {safeSlides.map((s, idx) => (
                    <button
                      key={`dot-${s.id}`}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      aria-label={`Go to slide ${idx + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        idx === activeIndex
                          ? 'w-6 bg-amber-400'
                          : 'w-2 bg-white/35 hover:bg-white/60'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right Up Next Queue */}
      <div className="rounded-2xl border border-white/10 bg-zinc-900/70 p-5 lg:col-span-4 flex flex-col justify-between space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-amber-400 uppercase tracking-wider">
            Up Next
          </h2>
          <Link href="/browse" className="text-xs font-bold text-zinc-400 hover:text-white">
            Browse All →
          </Link>
        </div>

        <div className="space-y-3">
          {upNextItems.map(({ item, slideIdx }) => {
            const thumb = resolvePoster(item, 'w185');
            return (
              <div
                key={`upnext-${item.id}`}
                className="flex items-center gap-3 rounded-xl border border-white/5 bg-zinc-950/75 p-2.5 hover:border-amber-400/50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setActiveIndex(slideIdx)}
                  className="h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-zinc-800"
                  title="Show in spotlight"
                >
                  {thumb && (
                    <img
                      src={thumb}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  )}
                </button>

                <div className="min-w-0 flex-1 space-y-1">
                  <Link
                    href={`/title/${item.slug}`}
                    prefetch={false}
                    className="block text-xs sm:text-sm font-bold text-white hover:text-amber-400 line-clamp-1"
                  >
                    {item.title}
                  </Link>
                  <p className="text-[11px] text-zinc-400">
                    {item.release_year || ''} •{' '}
                    {item.media_type === 'tv' || item.media_type === 'series' ? 'Web Series' : 'Movie'}
                  </p>
                  <div className="flex items-center gap-3">
                    {item.displayRating && (
                      <span className="text-[11px] font-bold text-amber-400">
                        ★ {item.displayRating.toFixed(1)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveIndex(slideIdx)}
                      className="text-[11px] font-semibold text-zinc-400 hover:text-amber-400"
                    >
                      Slide Preview
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
