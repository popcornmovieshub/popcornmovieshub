'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';

const PAGE_SIZE = 30;

const QUICK_PRESETS = [
  { id: 'all', label: 'All Hub' },
  { id: 'bolly_movies', label: 'Bollywood Movies' },
  { id: 'bolly_series', label: 'Bollywood Series' },
  { id: 'holly_movies', label: 'Hollywood Movies' },
  { id: 'holly_series', label: 'Hollywood Series' },
  { id: 'south', label: 'South Indian' },
  { id: 'animated', label: 'Animated' },
  { id: 'comedy', label: 'Comedy' },
  { id: 'horror', label: 'Horror' },
  { id: 'y2026', label: '2026 Releases' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'tv_shows', label: 'TV Shows' },
];

const INDUSTRIES = [
  { code: 'all', label: 'All Industries' },
  { code: 'bollywood', label: 'Bollywood' },
  { code: 'hollywood', label: 'Hollywood' },
  { code: 'south', label: 'South Indian' },
];

const SOUTH_LANGS = [
  { code: 'all', label: 'All South' },
  { code: 'te', label: 'Telugu' },
  { code: 'ta', label: 'Tamil' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'kn', label: 'Kannada' },
];

const FORMATS = [
  { code: 'scripted', label: 'Movies & Web Series' },
  { code: 'movie', label: 'Movies' },
  { code: 'series', label: 'Web Series' },
  { code: 'animated', label: 'Animated' },
  { code: 'tv_show', label: 'TV Shows' },
  { code: 'all', label: 'Everything' },
];

const FEATURED_GENRES = [
  'All',
  'Action',
  'Comedy',
  'Horror',
  'Thriller',
  'Drama',
  'Sci-Fi',
  'Romance',
  'Crime',
  'Adventure',
  'Animation',
  'Mystery',
  'Family',
  'Fantasy',
];

function resolvePoster(item) {
  const raw = item?.poster_url || item?.poster_path;
  if (!raw) return null;
  if (raw.startsWith('http')) return raw;
  return `https://image.tmdb.org/t/p/w500${raw.startsWith('/') ? '' : '/'}${raw}`;
}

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

function getIndustryBadge(item) {
  if (item.industry === 'bollywood') return 'Bollywood';
  if (item.industry === 'hollywood') return 'Hollywood';
  if (item.industry === 'south') {
    const map = { te: 'Telugu', ta: 'Tamil', ml: 'Malayalam', kn: 'Kannada' };
    return map[item.original_language] || 'South';
  }
  return null;
}

function getTypeLabel(mediaType) {
  if (mediaType === 'tv_show') return 'TV Show';
  if (mediaType === 'series') return 'Web Series';
  return 'Movie';
}

function matchesGenreSelection(itemGenres = [], targetGenre = 'All') {
  if (!targetGenre || targetGenre === 'All') return true;
  const target = targetGenre.toLowerCase();
  const lowerList = itemGenres.map((g) => g.toLowerCase());
  if (target === 'sci-fi') {
    return lowerList.some((g) =>
      ['science fiction', 'sci-fi', 'sci-fi & fantasy'].includes(g)
    );
  }
  return lowerList.includes(target);
}

export default function BrowseHubClient({ items = [] }) {
  const [activePreset, setActivePreset] = useState('all');
  const [searchText, setSearchText] = useState('');
  const [industry, setIndustry] = useState('all');
  const [southLang, setSouthLang] = useState('all');
  const [format, setFormat] = useState('scripted');
  const [genre, setGenre] = useState('All');
  const [year, setYear] = useState('all');
  const [minRating, setMinRating] = useState('0');
  const [status, setStatus] = useState('all');
  const [sortBy, setSortBy] = useState('popularity');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const catalogStats = useMemo(() => {
    let movies = 0;
    let series = 0;
    let tvShows = 0;
    for (const item of items) {
      if (item.media_type === 'movie') movies++;
      else if (item.media_type === 'series') series++;
      else if (item.media_type === 'tv_show') tvShows++;
    }
    return { total: items.length, movies, series, tvShows };
  }, [items]);

  const availableYears = useMemo(() => {
    const set = new Set();
    for (const item of items) {
      if (item.release_year && item.release_year >= 1980) {
        set.add(String(item.release_year));
      }
    }
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [items]);

  const extraGenres = useMemo(() => {
    const featuredLower = new Set(FEATURED_GENRES.map((g) => g.toLowerCase()));
    featuredLower.add('science fiction');
    featuredLower.add('sci-fi & fantasy');
    const counts = new Map();
    for (const item of items) {
      for (const g of item.genres || []) {
        if (!featuredLower.has(g.toLowerCase())) {
          counts.set(g, (counts.get(g) || 0) + 1);
        }
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [items]);

  function applyPreset(presetId) {
    setActivePreset(presetId);
    setSearchText('');
    setSouthLang('all');
    setMinRating('0');
    setVisibleCount(PAGE_SIZE);

    if (presetId === 'bolly_movies') {
      setIndustry('bollywood');
      setFormat('movie');
      setGenre('All');
      setYear('all');
      setStatus('released');
      setSortBy('popularity');
    } else if (presetId === 'bolly_series') {
      setIndustry('bollywood');
      setFormat('series');
      setGenre('All');
      setYear('all');
      setStatus('released');
      setSortBy('popularity');
    } else if (presetId === 'holly_movies') {
      setIndustry('hollywood');
      setFormat('movie');
      setGenre('All');
      setYear('all');
      setStatus('released');
      setSortBy('popularity');
    } else if (presetId === 'holly_series') {
      setIndustry('hollywood');
      setFormat('series');
      setGenre('All');
      setYear('all');
      setStatus('released');
      setSortBy('popularity');
    } else if (presetId === 'south') {
      setIndustry('south');
      setFormat('scripted');
      setGenre('All');
      setYear('all');
      setStatus('released');
      setSortBy('popularity');
    } else if (presetId === 'animated') {
      setIndustry('all');
      setFormat('animated');
      setGenre('All');
      setYear('all');
      setStatus('all');
      setSortBy('popularity');
    } else if (presetId === 'comedy') {
      setIndustry('all');
      setFormat('scripted');
      setGenre('Comedy');
      setYear('all');
      setStatus('all');
      setSortBy('popularity');
    } else if (presetId === 'horror') {
      setIndustry('all');
      setFormat('scripted');
      setGenre('Horror');
      setYear('all');
      setStatus('all');
      setSortBy('popularity');
    } else if (presetId === 'y2026') {
      setIndustry('all');
      setFormat('scripted');
      setGenre('All');
      setYear('2026');
      setStatus('all');
      setSortBy('popularity');
    } else if (presetId === 'upcoming') {
      setIndustry('all');
      setFormat('scripted');
      setGenre('All');
      setYear('all');
      setStatus('upcoming');
      setSortBy('release_asc');
    } else if (presetId === 'tv_shows') {
      setIndustry('all');
      setFormat('tv_show');
      setGenre('All');
      setYear('all');
      setStatus('all');
      setSortBy('popularity');
    } else {
      setIndustry('all');
      setFormat('scripted');
      setGenre('All');
      setYear('all');
      setStatus('all');
      setSortBy('popularity');
    }
  }

  const filteredItems = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const minR = Number(minRating || 0);

    const list = items.filter((item) => {
      if (q && !String(item.title || '').toLowerCase().includes(q)) {
        return false;
      }

      if (industry !== 'all' && item.industry !== industry) {
        return false;
      }

      if (industry === 'south' && southLang !== 'all' && item.original_language !== southLang) {
        return false;
      }

      if (format === 'scripted' && item.media_type === 'tv_show') return false;
      if (format === 'movie' && item.media_type !== 'movie') return false;
      if (format === 'series' && item.media_type !== 'series') return false;
      if (format === 'tv_show' && item.media_type !== 'tv_show') return false;
      if (format === 'animated') {
        const isAnim = (item.genres || []).some((g) => g.toLowerCase() === 'animation');
        if (!isAnim || item.media_type === 'tv_show') return false;
      }

      if (!matchesGenreSelection(item.genres, genre)) {
        return false;
      }

      if (year !== 'all' && String(item.release_year) !== year) {
        return false;
      }

      if (minR > 0 && Number(item.displayRating || 0) < minR) {
        return false;
      }

      if (status === 'released' && item.isUpcoming) return false;
      if (status === 'upcoming' && !item.isUpcoming) return false;

      return true;
    });

    const sorted = [...list];
    if (sortBy === 'rating') {
      sorted.sort((a, b) => Number(b.displayRating || 0) - Number(a.displayRating || 0));
    } else if (sortBy === 'release_desc') {
      sorted.sort((a, b) =>
        String(b.release_date || b.release_year || '').localeCompare(
          String(a.release_date || a.release_year || '')
        )
      );
    } else if (sortBy === 'release_asc') {
      sorted.sort((a, b) =>
        String(a.release_date || '9999-12-31').localeCompare(
          String(b.release_date || '9999-12-31')
        )
      );
    } else if (sortBy === 'title_asc') {
      sorted.sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
    } else {
      sorted.sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0));
    }

    return sorted;
  }, [items, searchText, industry, southLang, format, genre, year, minRating, status, sortBy]);

  const visibleItems = filteredItems.slice(0, visibleCount);
  const hasMore = visibleCount < filteredItems.length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10 pb-16 space-y-8">
      {/* Main All-In-One Hub Header */}
      <section className="rounded-2xl border border-white/10 bg-zinc-900/75 p-5 sm:p-8 space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wide text-black">
                Complete Discovery Hub
              </span>
              <span className="text-xs font-semibold text-zinc-400">
                {catalogStats.movies} Movies • {catalogStats.series} Web Series • {catalogStats.tvShows} TV Shows
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
              Browse All Movies, Web Series &amp; TV Shows
            </h1>
            <p className="max-w-3xl text-xs sm:text-sm text-zinc-400">
              Explore Bollywood, Hollywood, South Indian, Animated, Comedy, Horror, and upcoming releases with year, rating, and format filters.
            </p>
          </div>

          {/* Instant Filter Search Box */}
          <div className="w-full lg:w-80">
            <input
              type="text"
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Filter titles in catalog..."
              className="w-full rounded-xl border border-white/15 bg-zinc-950 px-4 py-2.5 text-xs sm:text-sm text-white placeholder-zinc-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>

        {/* One-Click Hub Shortcuts */}
        <div className="space-y-2">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-500">
            Quick Hub Shortcuts
          </p>
          <div className="flex flex-wrap gap-2">
            {QUICK_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  activePreset === p.id
                    ? 'bg-amber-400 text-black'
                    : 'border border-white/10 bg-zinc-950 text-zinc-300 hover:border-amber-400/60 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Industry & Format Row */}
        <div className="grid grid-cols-1 gap-4 border-t border-white/10 pt-4 lg:grid-cols-2">
          {/* Industry */}
          <div className="space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-500">
              Industry
            </p>
            <div className="flex flex-wrap gap-2">
              {INDUSTRIES.map((ind) => (
                <button
                  key={ind.code}
                  type="button"
                  onClick={() => {
                    setActivePreset('');
                    setIndustry(ind.code);
                    setSouthLang('all');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                    industry === ind.code
                      ? 'bg-amber-400 text-black'
                      : 'border border-white/10 bg-zinc-950 text-zinc-300 hover:border-amber-400/50'
                  }`}
                >
                  {ind.label}
                </button>
              ))}
            </div>

            {industry === 'south' && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SOUTH_LANGS.map((sl) => (
                  <button
                    key={sl.code}
                    type="button"
                    onClick={() => {
                      setSouthLang(sl.code);
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                      southLang === sl.code
                        ? 'bg-white text-black'
                        : 'bg-zinc-800 text-zinc-300 hover:text-white'
                    }`}
                  >
                    {sl.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Content Type / Format */}
          <div className="space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-500">
              Content Type
            </p>
            <div className="flex flex-wrap gap-2">
              {FORMATS.map((fmt) => (
                <button
                  key={fmt.code}
                  type="button"
                  onClick={() => {
                    setActivePreset('');
                    setFormat(fmt.code);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                    format === fmt.code
                      ? 'bg-white text-black'
                      : 'border border-white/10 bg-zinc-950 text-zinc-300 hover:border-white/40'
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Genre Pills Row */}
        <div className="space-y-2 border-t border-white/10 pt-4">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-500">
            Genre (Comedy, Horror, Action, Sci-Fi &amp; More)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {FEATURED_GENRES.map((gName) => (
              <button
                key={gName}
                type="button"
                onClick={() => {
                  setActivePreset('');
                  setGenre(gName);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
                  genre === gName
                    ? 'bg-amber-400 text-black'
                    : 'border border-white/10 bg-zinc-950 text-zinc-300 hover:border-amber-400/50 hover:text-white'
                }`}
              >
                {gName}
              </button>
            ))}
          </div>
        </div>

        {/* Year, Rating, Status, Sort Dropdowns */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-white/10 pt-4">
          <select
            value={year}
            onChange={(e) => {
              setActivePreset('');
              setYear(e.target.value);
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

          <select
            value={minRating}
            onChange={(e) => {
              setActivePreset('');
              setMinRating(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            className="rounded-lg border border-white/15 bg-zinc-950 px-3 py-2 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
          >
            <option value="0">Any Rating</option>
            <option value="8.5">8.5+ Masterpiece</option>
            <option value="8">8.0+ Top Rated</option>
            <option value="7">7.0+ Great</option>
            <option value="6">6.0+ Good</option>
          </select>

          <select
            value={status}
            onChange={(e) => {
              setActivePreset('');
              setStatus(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            className="rounded-lg border border-white/15 bg-zinc-950 px-3 py-2 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
          >
            <option value="all">All (Released + Upcoming)</option>
            <option value="released">Released Only</option>
            <option value="upcoming">Upcoming Only</option>
          </select>

          {extraGenres.length > 0 && (
            <select
              value={FEATURED_GENRES.includes(genre) ? 'more' : genre}
              onChange={(e) => {
                if (e.target.value !== 'more') {
                  setActivePreset('');
                  setGenre(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }
              }}
              className="rounded-lg border border-white/15 bg-zinc-950 px-3 py-2 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="more">More Genres...</option>
              {extraGenres.map((eg) => (
                <option key={eg} value={eg}>
                  {eg}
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
            <option value="popularity">Sort: Most Popular</option>
            <option value="rating">Sort: Highest Rated</option>
            <option value="release_desc">Sort: Latest Release</option>
            <option value="release_asc">Sort: Upcoming Soonest</option>
            <option value="title_asc">Sort: Title (A–Z)</option>
          </select>

          <button
            type="button"
            onClick={() => applyPreset('all')}
            className="rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-400 hover:text-white"
          >
            Reset All
          </button>

          <span className="ml-auto text-xs font-extrabold text-amber-400">
            {filteredItems.length} titles found
          </span>
        </div>
      </section>

      {/* Results Grid */}
      {visibleItems.length === 0 ? (
        <section className="rounded-2xl border border-white/10 bg-zinc-900/60 p-10 text-center space-y-3">
          <h2 className="text-lg font-bold text-white">No matching titles found</h2>
          <p className="text-xs sm:text-sm text-zinc-400">
            Try lowering the minimum rating, switching content type, or resetting all filters.
          </p>
          <button
            type="button"
            onClick={() => applyPreset('all')}
            className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-extrabold text-black hover:bg-amber-300"
          >
            Reset All Filters
          </button>
        </section>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
            {visibleItems.map((item) => {
              const poster = resolvePoster(item);
              const indBadge = getIndustryBadge(item);
              const isAnim = (item.genres || []).some((g) => g.toLowerCase() === 'animation');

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

                    {/* Top-Left Industry / Animated Tag */}
                    {(isAnim || indBadge) && (
                      <span className="absolute top-2 left-2 rounded bg-black/80 border border-white/15 px-1.5 py-0.5 text-[10px] font-bold text-zinc-200">
                        {isAnim ? 'Animated' : indBadge}
                      </span>
                    )}

                    {/* Top-Right Rating or Release Date */}
                    {item.isUpcoming ? (
                      <span className="absolute top-2 right-2 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-black shadow">
                        {formatShortDate(item.release_date)}
                      </span>
                    ) : (
                      item.displayRating && (
                        <span className="absolute top-2 right-2 rounded-md bg-black/85 px-2 py-0.5 text-xs font-bold text-amber-400">
                          &#9733; {item.displayRating.toFixed(1)}
                        </span>
                      )
                    )}
                  </div>

                  <div className="p-3 space-y-1">
                    <h2 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                      {item.title}
                    </h2>
                    <p className="text-[11px] text-zinc-400 line-clamp-1">
                      {item.release_year || 'TBA'} &bull; {getTypeLabel(item.media_type)}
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
                Load More ({filteredItems.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
