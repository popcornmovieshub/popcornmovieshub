'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';

const PAGE_SIZE = 30;

const SOUTH_LANGS = [
  { code: 'all', label: 'All South' },
  { code: 'te', label: 'Telugu' },
  { code: 'ta', label: 'Tamil' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'kn', label: 'Kannada' },
];

const INDUSTRY_TABS = [
  { code: 'all', label: 'All' },
  { code: 'bollywood', label: 'Bollywood' },
  { code: 'hollywood', label: 'Hollywood' },
  { code: 'south', label: 'South' },
];

const CONTENT_TYPE_TABS = [
  { code: 'scripted', label: 'Movies & Series' },
  { code: 'movie', label: 'Movies' },
  { code: 'series', label: 'Web Series' },
  { code: 'tv_show', label: 'TV Shows' },
];

function resolvePoster(item) {
  const raw = item.poster_url || item.poster_path;
  if (!raw) return null;
  if (raw.startsWith('http')) return raw;
  return `https://image.tmdb.org/t/p/w500${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function formatShortReleaseDate(isoDate) {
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

export default function IndustryHubClient({
  badge,
  title,
  description,
  items = [],
  mode = 'standard',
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
        if (selectedIndustry !== 'all' && item.industry !== selectedIndustry) return false;
        if (!matchesTypeFilter(item)) return false;
      } else if (mode === 'catalog') {
        if (selectedIndustry !== 'all' && item.industry !== selectedIndustry) return false;
        if (!matchesTypeFilter(item)) return false;
        if (selectedStatus === 'released' && item.isUpcoming) return false;
        if (selectedStatus === 'upcoming' && !item.isUpcoming) return false;
      } else {
        if (selectedStatus === 'released' && item.isUpcoming) return false;
        if (selectedStatus === 'upcoming' && !item.isUpcoming) return false;

        if (mode === 'south') {
          if (selectedLang !== 'all' && item.original_language !== selectedLang) return false;
          if (!matchesTypeFilter(item)) return false;
        }
      }

      if (selectedYear !== 'all' && String(item.release_year) !== selectedYear) return false;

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
      sorted.sort((a, b) =>
        String(a.release_date || '9999-12-31').localeCompare(
          String(b.release_date || '9999-12-31')
        )
      );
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
    <div className="relative min-h-screen">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-amber-500/[0.08] via-amber-500/[0.02] to-transparent" />

      <div className="relative mx-auto max-w-7xl px-3.5 sm:px-4 pt-6 sm:pt-7 pb-16 space-y-6">
        {/* Clean Editorial Header */}
        <div className="space-y-2 border-b border-white/[0.08] pb-5">
          <span className="inline-block text-[11px] font-extrabold uppercase tracking-widest text-amber-400">
            {badge}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            {title}
          </h1>
          <p className="max-w-3xl text-xs sm:text-sm text-zinc-400">
            {description}
          </p>
        </div>

        {/* Optional Quick Links (Years / Genres) */}
        {Array.isArray(quickLinks) && quickLinks.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {quickLinks.map((ql) => (
              <Link
                key={ql.href}
                href={ql.href}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                  ql.active
                    ? 'bg-amber-400 text-zinc-950 shadow-sm'
                    : 'border border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {ql.label}
              </Link>
            ))}
          </div>
        )}

        {/* Segmented Filter Tracks */}
        {mode === 'south' && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.08] bg-white/[0.03] p-1 no-scrollbar">
              {SOUTH_LANGS.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    setSelectedLang(lang.code);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`cursor-pointer shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                    selectedLang === lang.code
                      ? 'bg-amber-400 text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.08] bg-white/[0.03] p-1 no-scrollbar">
              {CONTENT_TYPE_TABS.map((t) => (
                <button
                  key={t.code}
                  type="button"
                  onClick={() => {
                    setSelectedType(t.code);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`cursor-pointer shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                    selectedType === t.code
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {(mode === 'upcoming' || mode === 'catalog') && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.08] bg-white/[0.03] p-1 no-scrollbar">
              {INDUSTRY_TABS.map((ind) => (
                <button
                  key={ind.code}
                  type="button"
                  onClick={() => {
                    setSelectedIndustry(ind.code);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`cursor-pointer shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                    selectedIndustry === ind.code
                      ? 'bg-amber-400 text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {ind.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.08] bg-white/[0.03] p-1 no-scrollbar">
              {CONTENT_TYPE_TABS.map((t) => (
                <button
                  key={t.code}
                  type="button"
                  onClick={() => {
                    setSelectedType(t.code);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`cursor-pointer shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                    selectedType === t.code
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Compact Utility Dropdown Row */}
        <div className="flex flex-wrap items-center gap-2">
          {mode !== 'upcoming' && (
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              className="rounded-lg border border-white/10 bg-zinc-900/90 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:border-amber-400 focus:outline-none"
            >
              <option value="all">Status: All</option>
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
              className="rounded-lg border border-white/10 bg-zinc-900/90 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:border-amber-400 focus:outline-none"
            >
              <option value="all">Year: All</option>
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
              className="rounded-lg border border-white/10 bg-zinc-900/90 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:border-amber-400 focus:outline-none"
            >
              <option value="all">Genre: All</option>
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
            className="rounded-lg border border-white/10 bg-zinc-900/90 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:border-amber-400 focus:outline-none"
          >
            {mode === 'upcoming' ? (
              <>
                <option value="release_asc">Sort: Release Date</option>
                <option value="popularity">Sort: Most Anticipated</option>
              </>
            ) : (
              <>
                <option value="popularity">Sort: Popularity</option>
                <option value="rating">Sort: Highest Rated</option>
                <option value="release_desc">Sort: Newest First</option>
              </>
            )}
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="cursor-pointer rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-semibold text-zinc-400 hover:text-white"
          >
            Reset
          </button>

          <span className="ml-auto text-xs font-semibold text-zinc-400">
            Showing <span className="font-bold text-white">{filteredItems.length}</span> titles
          </span>
        </div>

        {/* Premium Poster Grid with Watch Trailer CTA */}
        {visibleItems.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] py-14 px-6 text-center space-y-3">
            <h2 className="text-lg font-bold text-white">No matching titles found</h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Try switching filters or clicking Reset to view all available titles.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="cursor-pointer rounded-xl bg-amber-400 px-5 py-2 text-xs font-extrabold text-zinc-950 hover:bg-amber-300"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            <div className="grid grid-cols-2 gap-3 sm:gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {visibleItems.map((item) => {
                const poster = resolvePoster(item);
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

                        {item.isUpcoming ? (
                          <span className="absolute top-2 right-2 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-zinc-950 shadow-md">
                            {formatShortReleaseDate(item.release_date)}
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
