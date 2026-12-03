'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

function resolveImage(raw, size = 'w1280') {
  if (!raw) return null;
  if (raw.startsWith('http')) return raw;
  return `https://image.tmdb.org/t/p/${size}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

export default function HeroSlider({ slides = [] }) {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [slides.length, paused]);

  if (!slides.length) return null;

  const item = slides[current] || slides[0];
  const backdrop = resolveImage(
    item.backdrop_url || item.backdrop_path || item.poster_url || item.poster_path,
    'w1280'
  );
  const poster = resolveImage(item.poster_url || item.poster_path, 'w500');
  const rating = item.imdb_rating || item.tmdb_rating;

  function prevSlide() {
    setCurrent((prev) => (prev - 1 + slides.length) % slides.length);
  }

  function nextSlide() {
    setCurrent((prev) => (prev + 1) % slides.length);
  }

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative lg:col-span-2 overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900 min-h-[360px] sm:min-h-[430px] flex items-end group"
    >
      {backdrop && (
        <img
          src={backdrop}
          alt={item.title}
          className="absolute inset-0 h-full w-full object-cover opacity-55 transition-all duration-500"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/65 to-transparent" />

      {/* Left < Arrow Button */}
      {slides.length > 1 && (
        <button
          type="button"
          onClick={prevSlide}
          aria-label="Previous slide"
          className="absolute left-3 top-1/2 -translate-y-1/2 z-20 flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-600/80 bg-black/70 text-xl font-black text-white hover:border-amber-400 hover:text-amber-400 transition-colors"
        >
          ‹
        </button>
      )}

      {/* Right > Arrow Button */}
      {slides.length > 1 && (
        <button
          type="button"
          onClick={nextSlide}
          aria-label="Next slide"
          className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-600/80 bg-black/70 text-xl font-black text-white hover:border-amber-400 hover:text-amber-400 transition-colors"
        >
          ›
        </button>
      )}

      <div className="relative z-10 flex items-end gap-4 sm:gap-6 px-12 sm:px-16 py-6 sm:py-8 w-full">
        {poster && (
          <img
            src={poster}
            alt={item.title}
            className="hidden sm:block w-32 md:w-36 rounded-2xl border border-zinc-700 shadow-2xl shrink-0"
          />
        )}
        <div className="space-y-3 max-w-xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-amber-400 px-2.5 py-0.5 text-xs font-black text-black">
              #{current + 1} TRENDING
            </span>
            <span className="rounded-lg bg-black/75 px-2.5 py-0.5 text-xs font-bold text-amber-400">
              ★ {rating ? Number(rating).toFixed(1) : 'NR'}
            </span>
            {item.release_year && (
              <span className="text-xs font-semibold text-zinc-300">{item.release_year}</span>
            )}
            <span className="rounded-md bg-zinc-800/90 px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-300">
              {item.media_type === 'tv' ? 'Series' : 'Movie'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight line-clamp-2">
            {item.title}
          </h1>

          {item.overview && (
            <p className="text-xs sm:text-sm text-zinc-300 line-clamp-2">{item.overview}</p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href={`/title/${item.slug}`}
              className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-black hover:bg-amber-300 transition-colors"
            >
              ▶ Watch Trailer &amp; Details
            </Link>
            <Link
              href="/watchlist"
              className="rounded-xl border border-zinc-700 bg-zinc-900/90 px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:border-amber-400"
            >
              + Watchlist
            </Link>
          </div>

          {/* Slide Dots */}
          {slides.length > 1 && (
            <div className="flex items-center gap-1.5 pt-2">
              {slides.map((s, idx) => (
                <button
                  key={s.id || idx}
                  type="button"
                  onClick={() => setCurrent(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === current ? 'w-6 bg-amber-400' : 'w-2 bg-zinc-600 hover:bg-zinc-400'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
