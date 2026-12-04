'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';

const YEAR_OPTIONS = [
  { key: 'all', label: 'All Years' },
  { key: '2026', label: '2026' },
  { key: '2025', label: '2025' },
  { key: '2024', label: '2024' },
  { key: '2023', label: '2023' },
  { key: '2020-2022', label: '2020 – 2022' },
  { key: 'older', label: 'Before 2020' },
];

const GENRE_OPTIONS = [
  'All Genres',
  'Science Fiction',
  'Horror',
  'Comedy',
  'Action',
  'Thriller',
  'Drama',
  'Romance',
  'Crime',
  'Fantasy',
  'Animation',
];

const LANG_OPTIONS = [
  { key: 'all', label: 'All Languages' },
  { key: 'hi', label: 'Hindi' },
  { key: 'south', label: 'South Indian' },
  { key: 'en', label: 'English' },
];

const SORT_OPTIONS = [
  { key: 'trending', label: 'Trending' },
  { key: 'rating', label: 'Top Rated' },
  { key: 'latest', label: 'Latest Release' },
  { key: 'boxoffice', label: 'Box Office' },
];

function resolvePoster(raw) {
  if (!raw) return null;
  if (raw.startsWith('http')) return raw;
  return `https://image.tmdb.org/t/p/w500${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function parseGenres(raw) {
  if (Array.isArray(raw)) {
    return raw.map((g) => (typeof g === 'string' ? g : g?.name)).filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function matchesGenre(itemGenres, target) {
  if (!target || target === 'All Genres') return true;
  const t = target.toLowerCase();
  return itemGenres.some((g) => {
    const gl = g.toLowerCase();
    if (t === 'science fiction') {
      return gl.includes('science fiction') || gl.includes('sci-fi') || gl === 'scifi';
    }
    return gl.includes(t);
  });
}

function matchesYear(releaseYear, yearFilter) {
  if (!yearFilter || yearFilter === 'all') return true;
  const y = Number(releaseYear || 0);
  if (yearFilter === '2020-2022') return y >= 2020 && y <= 2022;
  if (yearFilter === 'older') return y > 0 && y < 2020;
  return y === Number(yearFilter);
}

function matchesLang(langCode, langFilter) {
  if (!langFilter || langFilter === 'all') return true;
  const code = String(langCode || '').toLowerCase();
  if (langFilter === 'south') {
    return ['ta', 'te', 'ml', 'kn'].includes(code);
  }
  return code === langFilter;
}

function TitleCard({ item, badgeLabel }) {
  const poster = resolvePoster(item.poster_url || item.poster_path);
  const rating = item.imdb_rating || item.tmdb_rating;

  return (
    <Link
      href={`/title/${item.slug}`}
      className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900/70 hover:border-amber-400/60 transition-all flex flex-col"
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

        {rating > 0 && (
          <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/85 px-2 py-0.5 text-xs font-bold text-amber-400">
            <svg className="h-3 w-3 fill-amber-400" viewBox="0 0 24 24">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
            {Number(rating).toFixed(1)}
          </span>
        )}

        <span className="absolute bottom-2 left-2 rounded bg-black/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-200">
          {badgeLabel}
        </span>
      </div>

      <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
        <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
          {item.title}
        </h3>
        <div className="flex items-center justify-between text-[11px] text-zinc-400">
          <span>{item.release_year || 'TBA'}</span>
          <span className="uppercase">{item.original_language || 'EN'}</span>
        </div>
      </div>
    </Link>
  );
}

export default function CatalogHub({
  heading,
  subtitle,
  badgeLabel,
  items = [],
  initialYear = 'all',
  initialGenre = 'All Genres',
  initialLang = 'all',
  initialSort = 'trending',
}) {
  const [selectedYear, setSelectedYear] = useState(initialYear || 'all');
  const [selectedGenre, setSelectedGenre] = useState(initialGenre || 'All Genres');
  const [selectedLang, setSelectedLang] = useState(initialLang || 'all');
  const [selectedSort, setSelectedSort] = useState(initialSort || 'trending');
  const [visibleCount, setVisibleCount] = useState(24);

  const normalizedItems = useMemo(
    () =>
      items.map((item) => ({
        ...item,
        _genres: parseGenres(item.genres),
      })),
    [items]
  );

  const isFiltered =
    selectedYear !== 'all' ||
    selectedGenre !== 'All Genres' ||
    selectedLang !== 'all' ||
    selectedSort !== 'trending';

  function updateQueryUrl(y, g, l, s) {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    if (y && y !== 'all') params.set('year', y);
    if (g && g !== 'All Genres') params.set('genre', g);
    if (l && l !== 'all') params.set('lang', l);
    if (s && s !== 'trending') params.set('sort', s);
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', nextUrl);
  }

  function applyFilter({ year = selectedYear, genre = selectedGenre, lang = selectedLang, sort = selectedSort }) {
    setSelectedYear(year);
    setSelectedGenre(genre);
    setSelectedLang(lang);
    setSelectedSort(sort);
    setVisibleCount(24);
    updateQueryUrl(year, genre, lang, sort);
  }

  function resetFilters() {
    applyFilter({ year: 'all', genre: 'All Genres', lang: 'all', sort: 'trending' });
  }

  const filteredItems = useMemo(() => {
    const list = normalizedItems.filter(
      (item) =>
        matchesYear(item.release_year, selectedYear) &&
        matchesGenre(item._genres, selectedGenre) &&
        matchesLang(item.original_language, selectedLang)
    );

    return [...list].sort((a, b) => {
      if (selectedSort === 'rating') {
        return Number(b.imdb_rating || b.tmdb_rating || 0) - Number(a.imdb_rating || a.tmdb_rating || 0);
      }
      if (selectedSort === 'latest') {
        return String(b.release_date || b.release_year || '').localeCompare(
          String(a.release_date || a.release_year || '')
        );
      }
      if (selectedSort === 'boxoffice') {
        return Number(b.revenue || 0) - Number(a.revenue || 0);
      }
      return Number(b.popularity || 0) - Number(a.popularity || 0);
    });
  }, [normalizedItems, selectedYear, selectedGenre, selectedLang, selectedSort]);

  // Curated Sections for Default Hub View
  const curatedSections = useMemo(() => {
    const sections = [
      {
        id: 'sec-2026',
        title: `2026 New ${badgeLabel} Releases`,
        items: normalizedItems.filter((i) => Number(i.release_year) === 2026).slice(0, 6),
        onSeeAll: () => applyFilter({ year: '2026', genre: 'All Genres', lang: 'all', sort: 'latest' }),
      },
      {
        id: 'sec-2025',
        title: `2025 Blockbusters & Hits`,
        items: normalizedItems.filter((i) => Number(i.release_year) === 2025).slice(0, 6),
        onSeeAll: () => applyFilter({ year: '2025', genre: 'All Genres', lang: 'all', sort: 'trending' }),
      },
      {
        id: 'sec-scifi',
        title: 'Science Fiction & Fantasy',
        items: normalizedItems.filter((i) => matchesGenre(i._genres, 'Science Fiction')).slice(0, 6),
        onSeeAll: () => applyFilter({ year: 'all', genre: 'Science Fiction', lang: 'all', sort: 'trending' }),
      },
      {
        id: 'sec-horror',
        title: 'Horror & Supernatural',
        items: normalizedItems.filter((i) => matchesGenre(i._genres, 'Horror')).slice(0, 6),
        onSeeAll: () => applyFilter({ year: 'all', genre: 'Horror', lang: 'all', sort: 'trending' }),
      },
      {
        id: 'sec-comedy',
        title: 'Comedy & Entertainers',
        items: normalizedItems.filter((i) => matchesGenre(i._genres, 'Comedy')).slice(0, 6),
        onSeeAll: () => applyFilter({ year: 'all', genre: 'Comedy', lang: 'all', sort: 'trending' }),
      },
      {
        id: 'sec-action',
        title: 'Action & Thriller',
        items: normalizedItems.filter((i) => matchesGenre(i._genres, 'Action')).slice(0, 6),
        onSeeAll: () => applyFilter({ year: 'all', genre: 'Action', lang: 'all', sort: 'trending' }),
      },
    ];
    return sections.filter((s) => s.items.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalizedItems, badgeLabel]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10 pb-16 space-y-8">
      {/* Page Header */}
      <div className="space-y-2 border-b border-white/10 pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-amber-400 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide text-black">
            {badgeLabel} Hub
          </span>
          <span className="rounded-md border border-white/15 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-300">
            {normalizedItems.length} Titles Indexed
          </span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">{heading}</h1>
        <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">{subtitle}</p>
      </div>

      {/* Multi-Filter Control Bar */}
      <section className="rounded-2xl border border-white/10 bg-zinc-900/70 p-4 sm:p-5 space-y-4">
        {/* Quick Year Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="shrink-0 text-xs font-bold uppercase tracking-wider text-zinc-400 mr-1">
            Year:
          </span>
          {YEAR_OPTIONS.map((yr) => {
            const active = selectedYear === yr.key;
            return (
              <button
                key={yr.key}
                type="button"
                onClick={() => applyFilter({ year: yr.key })}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-amber-400 text-black'
                    : 'border border-white/10 bg-zinc-950 text-zinc-300 hover:border-white/25'
                }`}
              >
                {yr.label}
              </button>
            );
          })}
        </div>

        {/* Quick Genre Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="shrink-0 text-xs font-bold uppercase tracking-wider text-zinc-400 mr-1">
            Genre:
          </span>
          {GENRE_OPTIONS.map((g) => {
            const active = selectedGenre === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => applyFilter({ genre: g })}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-amber-400 text-black'
                    : 'border border-white/10 bg-zinc-950 text-zinc-300 hover:border-white/25'
                }`}
              >
                {g}
              </button>
            );
          })}
        </div>

        {/* Language + Sort + Reset Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            {LANG_OPTIONS.map((l) => {
              const active = selectedLang === l.key;
              return (
                <button
                  key={l.key}
                  type="button"
                  onClick={() => applyFilter({ lang: l.key })}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border border-amber-400/60 bg-amber-400/15 text-amber-300'
                      : 'border border-white/10 bg-zinc-950 text-zinc-300 hover:border-white/25'
                  }`}
                >
                  {l.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            <label htmlFor="hub-sort" className="text-xs font-semibold text-zinc-400">
              Sort:
            </label>
            <select
              id="hub-sort"
              value={selectedSort}
              onChange={(e) => applyFilter({ sort: e.target.value })}
              className="rounded-lg border border-white/15 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
            >
              {SORT_OPTIONS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>

            {isFiltered && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition-colors"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      </section>

      {/* VIEW 1: Filtered Results Grid */}
      {isFiltered ? (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
              Filtered Results ({filteredItems.length})
            </h2>
            <span className="text-xs text-zinc-400">
              {selectedYear !== 'all' ? `${selectedYear} • ` : ''}
              {selectedGenre !== 'All Genres' ? `${selectedGenre} • ` : ''}
              {selectedLang !== 'all' ? `${selectedLang.toUpperCase()}` : 'All Languages'}
            </span>
          </div>

          {filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-10 text-center space-y-3">
              <p className="text-sm text-zinc-300">
                No {badgeLabel.toLowerCase()} titles matched this exact Year + Genre combination yet.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-extrabold text-black hover:bg-amber-300"
              >
                View All {badgeLabel} Sections
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
                {filteredItems.slice(0, visibleCount).map((item) => (
                  <TitleCard key={item.id} item={item} badgeLabel={badgeLabel} />
                ))}
              </div>

              {visibleCount < filteredItems.length && (
                <div className="pt-4 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 24)}
                    className="rounded-xl border border-white/15 bg-zinc-900 px-6 py-2.5 text-xs font-bold text-white hover:border-amber-400 hover:text-amber-400 transition-colors"
                  >
                    Load More ({filteredItems.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      ) : (
        /* VIEW 2: Default Curated Year & Genre Sections + Complete Catalog */
        <div className="space-y-12">
          {curatedSections.map((section) => (
            <section key={section.id} className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
                  {section.title}
                </h2>
                <button
                  type="button"
                  onClick={section.onSeeAll}
                  className="inline-flex items-center gap-1 text-xs font-bold text-amber-400 hover:underline"
                >
                  <span>See All</span>
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
                {section.items.map((item) => (
                  <TitleCard key={`${section.id}-${item.id}`} item={item} badgeLabel={badgeLabel} />
                ))}
              </div>
            </section>
          ))}

          {/* Full Catalog Grid at Bottom */}
          <section className="space-y-4 pt-4 border-t border-white/10">
            <div className="flex items-center justify-between">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
                Explore All {badgeLabel} ({normalizedItems.length})
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
              {normalizedItems.slice(0, visibleCount).map((item) => (
                <TitleCard key={`all-${item.id}`} item={item} badgeLabel={badgeLabel} />
              ))}
            </div>

            {visibleCount < normalizedItems.length && (
              <div className="pt-4 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 24)}
                  className="rounded-xl border border-white/15 bg-zinc-900 px-6 py-2.5 text-xs font-bold text-white hover:border-amber-400 hover:text-amber-400 transition-colors"
                >
                  Load More ({normalizedItems.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
