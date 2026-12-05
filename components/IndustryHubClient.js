'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';

const PAGE_SIZE = 25;

const SOUTH_LANGS = [
  { code: 'all', label: 'All South' },
  { code: 'te', label: 'Telugu' },
  { code: 'ta', label: 'Tamil' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'kn', label: 'Kannada' },
];

const INDUSTRY_TABS = [
  { code: 'all', label: 'All Industries' },
  { code: 'bollywood', label: 'Bollywood' },
  { code: 'hollywood', label: 'Hollywood' },
  { code: 'south', label: 'South Indian' },
];

const CONTENT_TYPE_TABS = [
  { code: 'scripted', label: 'Movies & Web Series' },
  { code: 'movie', label: 'Movies Only' },
  { code: 'series', label: 'Web Series Only' },
  { code: 'tv_show', label: 'TV Shows' },
];

function resolvePoster(item) {
  const raw = item.poster_url || item.poster_path;
  if (!raw) return null;
  if (raw.startsWith('http')) return raw;
  return `https://image.tmdb.org/t/p/w500${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function formatShortReleaseDate(isoDate) {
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

function getTypeLabel(mediaType) {
  if (mediaType === 'tv_show') return 'TV Show';
  if (mediaType === 'series') return 'Web Series';
  return 'Movie';
}

export default function IndustryHubClient({
  badge,
  title,
  description,
  items = [],
  mode = 'standard', // 'standard' | 'south' | 'upcoming' | 'catalog'
  initialYear = 'all',
  initialGenre = 'all',
  hideYearDropdown = false,
  hideGenreDropdown = false,
  quickLinks = [],
}) {
  const [selectedIndustry, setSelectedIndustry] = useState('all');
  const [selectedLang, setSelectedLang] = useState('all');
  const [selectedType, setSelectedType] = useState(
    mode === 'catalog' || mode === 'south' || mode === 'upcoming' ? 'scripted' : 'all'
  );
  const [selectedStatus, setSelectedStatus] = useState(
    mode === 'upcoming' ? 'upcoming' : mode === 'catalog' ? 'all' : 'released'
  );
  const [selectedYear, setSelectedYear] = useState(String(initialYear || 'all'));
  const [selectedGenre, setSelectedGenre] = useState(String(initialGenre || 'all'));
  const [sortBy, setSortBy] = useState(
    mode === 'upcoming' ? 'release_asc' : 'popularity'
  );
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const availableYears = useMemo(() => {
    const yearsSet = new Set();
    for (const item of items) {
      if (item.release_year && item.release_year >= 1980) {
        yearsSet.add(String(item.release_year));
      }
    }
    return Array.from(yearsSet).sort((a, b) => Number(b) - Number(a));
  }, [items]);

  const availableGenres = useMemo(() => {
    const counts = new Map();
    for (const item of items) {
      for (const g of item.genres || []) {
        counts.set(g, (counts.get(g) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [items]);

  function matchesTypeFilter(item) {
    if (selectedType === 'all') return true;
    if (selectedType === 'scripted') return item.media_type !== 'tv_show';
    if (selectedType === 'movie') return item.media_type === 'movie';
    if (selectedType === 'series') return item.media_type === 'series';
    if (selectedType === 'tv_show') return item.media_type === 'tv_show';
    return true;
  }

  const filteredItems = useMemo(() => {
    const filtered = items.filter((item) => {
      if (mode === 'upcoming') {
        if (!item.isUpcoming) return false;
        if (selectedIndustry !== 'all' && item.industry !== selectedIndustry) {
          return false;
        }
        if (!matchesTypeFilter(item)) return false;
      } else if (mode === 'catalog') {
        if (selectedIndustry !== 'all' && item.industry !== selectedIndustry) {
          return false;
        }
        if (!matchesTypeFilter(item)) return false;
        if (selectedStatus === 'released' && item.isUpcoming) return false;
        if (selectedStatus === 'upcoming' && !item.isUpcoming) return false;
      } else {
        if (selectedStatus === 'released' && item.isUpcoming) return false;
        if (selectedStatus === 'upcoming' && !item.isUpcoming) return false;

        if (mode === 'south') {
          if (selectedLang !== 'all' && item.original_language !== selectedLang) {
            return false;
          }
          if (!matchesTypeFilter(item)) return false;
        }
      }

      if (selectedYear !== 'all' && String(item.release_year) !== selectedYear) {
        return false;
      }

      if (selectedGenre !== 'all') {
        const matchGenre = (item.genres || []).some(
          (g) => g.toLowerCase() === selectedGenre.toLowerCase()
        );
        if (!matchGenre) return false;
      }

      return true;
    });

    const sorted = [...filtered];
    if (sortBy === 'rating') {
      sorted.sort((a, b) => Number(b.displayRating || 0) - Number(a.displayRating || 0));
    } else if (sortBy === 'release_desc') {
      sorted.sort((a, b) =>
        String(b.release_date || b.release_year || '').localeCompare(
          String(a.release_date || a.release_year || '')
        )
      );
    } else if (sortBy === 'release_asc') {
      sorted.sort((a, b) => {
        const da = a.release_date || '9999-12-31';
        const db = b.release_date || '9999-12-31';
        return da.localeCompare(db);
      });
    } else {
      sorted.sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0));
    }

    return sorted;
  }, [
    items,
    mode,
    selectedIndustry,
    selectedLang,
    selectedType,
    selectedStatus,
    selectedYear,
    selectedGenre,
    sortBy,
  ]);

  const visibleItems = filteredItems.slice(0, visibleCount);
  const hasMore = visibleCount < filteredItems.length;

  function resetFilters() {
    setSelectedIndustry('all');
    setSelectedLang('all');
    setSelectedType(
      mode === 'catalog' || mode === 'south' || mode === 'upcoming' ? 'scripted' : 'all'
    );
    setSelectedStatus(
      mode === 'upcoming' ? 'upcoming' : mode === 'catalog' ? 'all' : 'released'
    );
    setSelectedYear(hideYearDropdown ? String(initialYear || 'all') : 'all');
    setSelectedGenre(hideGenreDropdown ? String(initialGenre || 'all') : 'all');
    setSortBy(mode === 'upcoming' ? 'release_asc' : 'popularity');
    setVisibleCount(PAGE_SIZE);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10 pb-16 space-y-8">
      {/* Header & SEO Intro */}
      <section className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6 sm:p-8 space-y-4">
        <div className="space-y-2">
          <span className="inline-block rounded-md bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wide text-black">
            {badge}
          </span>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
            {title}
          </h1>
          <p className="max-w-3xl text-xs sm:text-sm leading-relaxed text-zinc-400">
            {description}
          </p>
        </div>

        {/* Optional Quick Navigation Pills (Years / Genres) */}
        {Array.isArray(quickLinks) && quickLinks.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {quickLinks.map((ql) => (
              <Link
                key={ql.href}
                href={ql.href}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
                  ql.active
                    ? 'bg-amber-400 text-black'
                    : 'border border-white/10 bg-zinc-950 text-zinc-300 hover:border-amber-400/50 hover:text-white'
                }`}
              >
                {ql.label}
              </Link>
            ))}
          </div>
        )}

        {/* South Sub-Languages + Strict Type Tabs */}
        {mode === 'south' && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {SOUTH_LANGS.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => {
                  setSelectedLang(lang.code);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                  selectedLang === lang.code
                    ? 'bg-amber-400 text-black'
                    : 'border border-white/10 bg-zinc-950 text-zinc-300 hover:border-amber-400/50'
                }`}
              >
                {lang.label}
              </button>
            ))}

            <span className="mx-1 text-zinc-700">|</span>

            {CONTENT_TYPE_TABS.map((t) => (
              <button
                key={t.code}
                type="button"
                onClick={() => {
                  setSelectedType(t.code);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                  selectedType === t.code
                    ? 'bg-white text-black'
                    : 'border border-white/10 bg-zinc-950 text-zinc-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* Upcoming & Catalog (Year/Genre) Industry + Strict Type Tabs */}
        {(mode === 'upcoming' || mode === 'catalog') && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {INDUSTRY_TABS.map((ind) => (
              <button
                key={ind.code}
                type="button"
                onClick={() => {
                  setSelectedIndustry(ind.code);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                  selectedIndustry === ind.code
                    ? 'bg-amber-400 text-black'
                    : 'border border-white/10 bg-zinc-950 text-zinc-300 hover:border-amber-400/50'
                }`}
              >
                {ind.label}
              </button>
            ))}

            <span className="mx-1 text-zinc-700">|</span>

            {CONTENT_TYPE_TABS.map((t) => (
              <button
                key={t.code}
                type="button"
                onClick={() => {
                  setSelectedType(t.code);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                  selectedType === t.code
                    ? 'bg-white text-black'
                    : 'border border-white/10 bg-zinc-950 text-zinc-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* Dropdown Filter Bar */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-white/10 pt-4">
          {mode !== 'upcoming' && (
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              className="rounded-lg border border-white/15 bg-zinc-950 px-3 py-2 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="all">All (Released + Upcoming)</option>
              <option value="released">Released Only</option>
              <option value="upcoming">Upcoming</option>
            </select>
          )}

          {!hideYearDropdown && (
            <select
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              className="rounded-lg border border-white/15 bg-zinc-950 px-3 py-2 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="all">All Years</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          )}

          {!hideGenreDropdown && (
            <select
              value={selectedGenre}
              onChange={(e) => {
                setSelectedGenre(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              className="rounded-lg border border-white/15 bg-zinc-950 px-3 py-2 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="all">All Genres</option>
              {availableGenres.map((genre) => (
                <option key={genre} value={genre}>
                  {genre}
                </option>
              ))}
            </select>
          )}

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            className="rounded-lg border border-white/15 bg-zinc-950 px-3 py-2 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
          >
            {mode === 'upcoming' ? (
              <>
                <option value="release_asc">Release Date (Soonest)</option>
                <option value="popularity">Most Anticipated</option>
              </>
            ) : (
              <>
                <option value="popularity">Most Popular</option>
                <option value="rating">Top Rated (IMDb / Score)</option>
                <option value="release_desc">Latest Release</option>
              </>
            )}
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-400 hover:text-white"
          >
            Reset
          </button>

          <span className="ml-auto text-xs font-semibold text-zinc-400">
            {filteredItems.length} titles found
          </span>
        </div>
      </section>

      {/* Results Grid */}
      {visibleItems.length === 0 ? (
        <section className="rounded-2xl border border-white/10 bg-zinc-900/60 p-10 text-center space-y-3">
          <h2 className="text-lg font-bold text-white">No matching titles found</h2>
          <p className="text-xs sm:text-sm text-zinc-400">
            Try switching filters (e.g. Movies Only, Web Series Only, or TV Shows) or click Reset.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-black hover:bg-amber-300"
          >
            Reset Filters
          </button>
        </section>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
            {visibleItems.map((item) => {
              const poster = resolvePoster(item);
              return (
                <Link
                  key={item.id}
                  href={`/title/${item.slug}`}
                  className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900/70 hover:border-amber-400/60 transition-all"
                >
                  <div className="relative aspect-[2/3] overflow-hidden bg-zinc-800">
                    {poster ? (
                      <img
                        src={poster}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs text-zinc-500">
                        {item.title}
                      </div>
                    )}

                    {item.isUpcoming ? (
                      <span className="absolute top-2 right-2 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-black shadow">
                        {formatShortReleaseDate(item.release_date)}
                      </span>
                    ) : (
                      item.displayRating && (
                        <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/85 px-2 py-0.5 text-xs font-bold text-amber-400">
                          <svg className="h-3 w-3 fill-amber-400" viewBox="0 0 24 24">
                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                          </svg>
                          {item.displayRating.toFixed(1)}
                        </span>
                      )
                    )}
                  </div>

                  <div className="p-3 space-y-1">
                    <h2 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                      {item.title}
                    </h2>
                    <p className="text-[11px] text-zinc-400 line-clamp-1">
                      {item.release_year || 'TBA'} • {getTypeLabel(item.media_type)}
                      {item.genres?.[0] ? ` • ${item.genres[0]}` : ''}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="rounded-xl border border-amber-400/50 bg-zinc-900 px-6 py-2.5 text-xs sm:text-sm font-extrabold text-amber-400 hover:bg-amber-400 hover:text-black transition-colors"
              >
                Load More
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
