'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';

const PAGE_SIZE = 30;

const INDUSTRIES = [
  { code: 'all', label: 'All' },
  { code: 'bollywood', label: 'Bollywood' },
  { code: 'hollywood', label: 'Hollywood' },
  { code: 'south', label: 'South' },
];

const SOUTH_LANGS = [
  { code: 'all', label: 'All South' },
  { code: 'te', label: 'Telugu' },
  { code: 'ta', label: 'Tamil' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'kn', label: 'Kannada' },
];

const FORMATS = [
  { code: 'scripted', label: 'All' },
  { code: 'movie', label: 'Movies' },
  { code: 'series', label: 'Web Series' },
  { code: 'animated', label: 'Animated' },
  { code: 'tv_show', label: 'TV Shows' },
];

const GENRE_STRIP = [
  'All Genres',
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
  if (!isoDate) return 'Soon';
  const d = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

function getIndustryTag(item) {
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

function extractYoutubeKey(rawVal) {
  if (!rawVal) return null;
  const str = String(rawVal).trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;
  const m = str.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function matchesGenreSelection(itemGenres = [], targetGenre = 'All Genres') {
  if (!targetGenre || targetGenre === 'All Genres') return true;
  const target = targetGenre.toLowerCase();
  const lowerList = itemGenres.map((g) => g.toLowerCase());
  if (target === 'sci-fi') {
    return lowerList.some((g) =>
      ['science fiction', 'sci-fi', 'sci-fi & fantasy'].includes(g)
    );
  }
  return lowerList.includes(target);
}

export default function BrowseHubClient({ items = [], initialParams = {} }) {
  const [searchText, setSearchText] = useState(String(initialParams?.q || ''));
  const [industry, setIndustry] = useState(String(initialParams?.industry || 'all'));
  const [southLang, setSouthLang] = useState('all');
  const [format, setFormat] = useState(String(initialParams?.type || 'scripted'));
  const [genre, setGenre] = useState(String(initialParams?.genre || 'All Genres'));
  const [year, setYear] = useState(String(initialParams?.year || 'all'));
  const [minRating, setMinRating] = useState(String(initialParams?.rating || '0'));
  const [status, setStatus] = useState(String(initialParams?.status || 'all'));
  const [sortBy, setSortBy] = useState(String(initialParams?.sort || 'popularity'));
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [activeTrailer, setActiveTrailer] = useState(null);
  const [loadingId, setLoadingId] = useState(null);

  async function handleWatchTrailer(item) {
    const existingKey = extractYoutubeKey(
      item.trailerKey || item.trailer_key || item.trailer_url || item.youtube_id
    );
    if (existingKey) {
      setActiveTrailer({ title: item.title, slug: item.slug, youtubeKey: existingKey });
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
            setActiveTrailer({ title: item.title, slug: item.slug, youtubeKey: ytVid.key });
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

  const catalogStats = useMemo(() => {
    let movies = 0;
    let series = 0;
    let tvShows = 0;
    for (const item of items) {
      if (item.media_type === 'movie') movies++;
      else if (item.media_type === 'series') series++;
      else if (item.media_type === 'tv_show') tvShows++;
    }
    return { movies, series, tvShows };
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

  const filteredItems = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const minR = Number(minRating || 0);

    const list = items.filter((item) => {
      if (q && !String(item.title || '').toLowerCase().includes(q)) return false;
      if (industry !== 'all' && item.industry !== industry) return false;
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

      if (!matchesGenreSelection(item.genres, genre)) return false;
      if (year !== 'all' && String(item.release_year) !== year) return false;
      if (minR > 0 && Number(item.displayRating || 0) < minR) return false;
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

  const hasActiveFilters =
    searchText.trim() !== '' ||
    industry !== 'all' ||
    format !== 'scripted' ||
    genre !== 'All Genres' ||
    year !== 'all' ||
    minRating !== '0' ||
    status !== 'all';

  function resetAll() {
    setSearchText('');
    setIndustry('all');
    setSouthLang('all');
    setFormat('scripted');
    setGenre('All Genres');
    setYear('all');
    setMinRating('0');
    setStatus('all');
    setSortBy('popularity');
    setVisibleCount(PAGE_SIZE);
  }

  const visibleItems = filteredItems.slice(0, visibleCount);
  const hasMore = visibleCount < filteredItems.length;

  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-amber-500/[0.08] via-amber-500/[0.02] to-transparent" />

      <div className="relative mx-auto max-w-7xl px-3.5 sm:px-4 pt-6 sm:pt-7 pb-16 space-y-6">
        {/* Compact Editorial Header + Integrated Search */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-white/[0.08] pb-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-amber-400">
              <span>Explore Catalog</span>
              <span className="text-zinc-600">&bull;</span>
              <span className="text-zinc-400">
                {catalogStats.movies} Movies &bull; {catalogStats.series} Series &bull; {catalogStats.tvShows} TV
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Discover Movies &amp; Web Series
            </h1>
          </div>

          <div className="relative w-full md:w-80">
            <svg
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Search inside catalog..."
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] pl-10 pr-8 py-2 text-xs sm:text-sm text-white placeholder-zinc-500 backdrop-blur-md focus:border-amber-400/70 focus:bg-zinc-900 focus:outline-none transition-colors"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-zinc-400 hover:text-white"
              >
                &times;
              </button>
            )}
          </div>
        </div>

        {/* Sleek Control Bar: Mobile Swipeable Tracks + Dropdowns */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.08] bg-white/[0.03] p-1 no-scrollbar">
              {INDUSTRIES.map((ind) => (
                <button
                  key={ind.code}
                  type="button"
                  onClick={() => {
                    setIndustry(ind.code);
                    setSouthLang('all');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`cursor-pointer shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                    industry === ind.code
                      ? 'bg-amber-400 text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {ind.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.08] bg-white/[0.03] p-1 no-scrollbar">
              {FORMATS.map((fmt) => (
                <button
                  key={fmt.code}
                  type="button"
                  onClick={() => {
                    setFormat(fmt.code);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`cursor-pointer shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                    format === fmt.code
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>

          {industry === 'south' && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <span className="shrink-0 mr-1 text-[11px] font-semibold text-zinc-500">Language:</span>
              {SOUTH_LANGS.map((sl) => (
                <button
                  key={sl.code}
                  type="button"
                  onClick={() => {
                    setSouthLang(sl.code);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`cursor-pointer shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    southLang === sl.code
                      ? 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/50'
                      : 'bg-white/[0.04] text-zinc-400 hover:text-white'
                  }`}
                >
                  {sl.label}
                </button>
              ))}
            </div>
          )}

          {/* Single-Line Horizontal Scrollable Genre Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {GENRE_STRIP.map((gName) => {
              const active = genre === gName;
              return (
                <button
                  key={gName}
                  type="button"
                  onClick={() => {
                    setGenre(gName);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`cursor-pointer shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-amber-400 text-zinc-950 font-bold shadow-sm'
                      : 'border border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-white/20 hover:bg-white/[0.07] hover:text-white'
                  }`}
                >
                  {gName}
                </button>
              );
            })}
          </div>

          {/* Compact Filter Dropdowns + Live Count */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <select
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              className="rounded-lg border border-white/10 bg-zinc-900/90 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:border-amber-400 focus:outline-none"
            >
              <option value="all">Year: All</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            <select
              value={minRating}
              onChange={(e) => {
                setMinRating(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              className="rounded-lg border border-white/10 bg-zinc-900/90 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:border-amber-400 focus:outline-none"
            >
              <option value="0">Rating: Any</option>
              <option value="8.5">8.5+ Masterpiece</option>
              <option value="8">8.0+ Top Rated</option>
              <option value="7">7.0+ Great</option>
              <option value="6">6.0+ Good</option>
            </select>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              className="rounded-lg border border-white/10 bg-zinc-900/90 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:border-amber-400 focus:outline-none"
            >
              <option value="all">Status: All</option>
              <option value="released">Released Only</option>
              <option value="upcoming">Upcoming Only</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              className="rounded-lg border border-white/10 bg-zinc-900/90 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:border-amber-400 focus:outline-none"
            >
              <option value="popularity">Sort: Popularity</option>
              <option value="rating">Sort: Highest Rated</option>
              <option value="release_desc">Sort: Newest First</option>
              <option value="release_asc">Sort: Upcoming Soonest</option>
              <option value="title_asc">Sort: A &ndash; Z</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAll}
                className="cursor-pointer rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-400/20 transition-colors"
              >
                Reset
              </button>
            )}

            <span className="ml-auto text-xs font-semibold text-zinc-400">
              Showing <span className="font-bold text-white">{filteredItems.length}</span> titles
            </span>
          </div>
        </div>

        {/* Premium Cinema Poster Grid with Watch Trailer CTA */}
        {visibleItems.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] py-14 px-6 text-center space-y-3">
            <h2 className="text-lg font-bold text-white">No titles match these filters</h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Try clearing your genre, year, or rating filter to explore more titles.
            </p>
            <button
              type="button"
              onClick={resetAll}
              className="cursor-pointer rounded-xl bg-amber-400 px-5 py-2 text-xs font-extrabold text-zinc-950 hover:bg-amber-300"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            <div className="grid grid-cols-2 gap-3 sm:gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {visibleItems.map((item) => {
                const poster = resolvePoster(item);
                const indTag = getIndustryTag(item);
                const isAnim = (item.genres || []).some((g) => g.toLowerCase() === 'animation');
                const isLoading = loadingId === item.id;

                return (
                  <div
                    key={item.id}
                    className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.04] to-white/[0.01] p-2 sm:p-2.5 shadow-[0_8px_30px_rgba(0,0,0,0.45)] backdrop-blur-md hover:border-amber-400/75 hover:from-amber-500/[0.07] hover:to-white/[0.03] hover:shadow-[0_14px_40px_rgba(251,191,36,0.16)] transition-all duration-300 sm:hover:-translate-y-1.5"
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
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-950 p-4 text-center text-xs font-semibold text-zinc-400">
                            {item.title}
                          </div>
                        )}

                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

                        {(isAnim || indTag) && (
                          <span className="absolute top-2 left-2 rounded-md border border-white/15 bg-black/70 px-2 py-0.5 text-[9px] sm:text-[10px] font-bold tracking-wide text-zinc-200 backdrop-blur-md">
                            {isAnim ? 'Animated' : indTag}
                          </span>
                        )}

                        {item.isUpcoming ? (
                          <span className="absolute top-2 right-2 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-zinc-950 shadow-md">
                            {formatShortDate(item.release_date)}
                          </span>
                        ) : (
                          item.displayRating && (
                            <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md border border-white/15 bg-black/80 px-2 py-0.5 text-[11px] sm:text-xs font-extrabold text-amber-400 backdrop-blur-md">
                              <span>&#9733;</span>
                              <span>{item.displayRating.toFixed(1)}</span>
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
                          {item.genres?.[0] ? ` • ${item.genres[0]}` : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleWatchTrailer(item)}
                      disabled={isLoading}
                      className="cursor-pointer mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] py-2 px-2.5 text-[11px] font-bold text-zinc-200 active:scale-95 hover:border-amber-400 hover:bg-gradient-to-r hover:from-amber-400 hover:to-amber-500 hover:text-zinc-950 transition-all duration-200"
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

            {hasMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="cursor-pointer rounded-full border border-white/15 bg-white/[0.05] px-7 py-2.5 text-xs sm:text-sm font-bold text-white hover:border-amber-400 hover:bg-amber-400 hover:text-zinc-950 transition-all"
                >
                  Load More ({filteredItems.length - visibleCount} more)
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Inline YouTube Trailer Modal */}
      {activeTrailer && (
        <div
          onClick={() => setActiveTrailer(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-3 sm:p-5 backdrop-blur-xl"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl overflow-hidden rounded-2xl border border-amber-400/30 bg-zinc-950 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.02] px-3.5 py-3 sm:px-5">
              <h3 className="text-xs sm:text-base font-bold text-white line-clamp-1">
                {activeTrailer.title} — Official Trailer
              </h3>
              <div className="flex shrink-0 items-center gap-3">
                <Link
                  href={`/title/${activeTrailer.slug}`}
                  className="text-[11px] sm:text-xs font-bold text-amber-400 hover:underline"
                >
                  Open Page &rarr;
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveTrailer(null)}
                  className="cursor-pointer rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-bold text-zinc-100 hover:bg-amber-400 hover:text-zinc-950 transition-colors"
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
    </div>
  );
}
