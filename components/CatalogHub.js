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

const resolvePoster = (raw) =>
  !raw ? null : raw.startsWith('http') ? raw : `https://image.tmdb.org/t/p/w500${raw.startsWith('/') ? '' : '/'}${raw}`;

function parseGenres(raw) {
  if (Array.isArray(raw)) return raw.map((g) => (typeof g === 'string' ? g : g?.name)).filter(Boolean);
  if (typeof raw === 'string') return raw.split(',').map((s) => s.trim()).filter(Boolean);
  return [];
}

function extractYoutubeKey(rawVal) {
  if (!rawVal) return null;
  const str = String(rawVal).trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;
  const m = str.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function matchesGenre(itemGenres, target) {
  if (!target || target === 'All Genres') return true;
  const t = target.toLowerCase();
  return itemGenres.some((g) => {
    const gl = g.toLowerCase();
    return t === 'science fiction'
      ? gl.includes('science fiction') || gl.includes('sci-fi') || gl === 'scifi'
      : gl.includes(t);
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
  return langFilter === 'south' ? ['ta', 'te', 'ml', 'kn'].includes(code) : code === langFilter;
}

function TitleCard({ item, badgeLabel, onWatchTrailer, isLoading }) {
  const poster = resolvePoster(item.poster_url || item.poster_path);
  const rating = item.imdb_rating || item.tmdb_rating;

  return (
    <div className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.04] to-white/[0.01] p-2 sm:p-2.5 shadow-[0_8px_30px_rgba(0,0,0,0.45)] backdrop-blur-md hover:border-amber-400/75 hover:from-amber-500/[0.07] hover:to-white/[0.03] transition-all duration-300 sm:hover:-translate-y-1.5">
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
            <div className="flex h-full w-full items-center justify-center bg-zinc-900 p-3 text-center text-xs text-zinc-400">
              {item.title}
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />

          {rating > 0 && (
            <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md border border-white/15 bg-black/80 px-2 py-0.5 text-[11px] sm:text-xs font-extrabold text-amber-400 backdrop-blur-md">
              &#9733; {Number(rating).toFixed(1)}
            </span>
          )}

          <span className="absolute bottom-2 left-2 rounded-md border border-white/15 bg-black/75 px-2 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-zinc-200 backdrop-blur-md">
            {badgeLabel}
          </span>
        </Link>

        <div className="mt-2.5 space-y-0.5 px-0.5">
          <Link
            href={`/title/${item.slug}`}
            className="block text-xs sm:text-sm font-bold text-white group-hover:text-amber-300 transition-colors line-clamp-1"
          >
            {item.title}
          </Link>
          <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-zinc-400">
            <span>{item.release_year || 'TBA'}</span>
            <span className="uppercase">{item.original_language || 'EN'}</span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onWatchTrailer(item)}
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
  const [activeTrailer, setActiveTrailer] = useState(null);
  const [loadingId, setLoadingId] = useState(null);

  async function handleWatchTrailer(item) {
    const existingKey = extractYoutubeKey(item.trailerKey || item.trailer_key || item.trailer_url || item.youtube_id);
    if (existingKey) {
      setActiveTrailer({ title: item.title, slug: item.slug, youtubeKey: existingKey });
      return;
    }

    const apiKey = process.env.NEXT_PUBLIC_TMDB_API_KEY || '';
    const tid = item.tmdb_id || item.id;

    if (apiKey && tid) {
      setLoadingId(item.id);
      try {
        const seg = item.media_type === 'movie' ? 'movie' : 'tv';
        const isBearer = String(apiKey).length > 45;
        const url = isBearer
          ? `https://api.themoviedb.org/3/${seg}/${tid}/videos?language=en-US`
          : `https://api.themoviedb.org/3/${seg}/${tid}/videos?language=en-US&api_key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url, { headers: isBearer ? { Authorization: `Bearer ${apiKey}` } : {} });
        if (res.ok) {
          const data = await res.json();
          const list = data?.results || [];
          const vid =
            list.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
            list.find((v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser')) ||
            list.find((v) => v.site === 'YouTube');
          if (vid?.key) {
            setLoadingId(null);
            setActiveTrailer({ title: item.title, slug: item.slug, youtubeKey: vid.key });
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

  const normalizedItems = useMemo(
    () => items.map((item) => ({ ...item, _genres: parseGenres(item.genres) })),
    [items]
  );

  const isFiltered =
    selectedYear !== 'all' ||
    selectedGenre !== 'All Genres' ||
    selectedLang !== 'all' ||
    selectedSort !== 'trending';

  function applyFilter({ year = selectedYear, genre = selectedGenre, lang = selectedLang, sort = selectedSort }) {
    setSelectedYear(year);
    setSelectedGenre(genre);
    setSelectedLang(lang);
    setSelectedSort(sort);
    setVisibleCount(24);
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams();
      if (year && year !== 'all') p.set('year', year);
      if (genre && genre !== 'All Genres') p.set('genre', genre);
      if (lang && lang !== 'all') p.set('lang', lang);
      if (sort && sort !== 'trending') p.set('sort', sort);
      const qs = p.toString();
      window.history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
    }
  }

  const resetFilters = () => applyFilter({ year: 'all', genre: 'All Genres', lang: 'all', sort: 'trending' });

  const filteredItems = useMemo(() => {
    const list = normalizedItems.filter(
      (item) =>
        matchesYear(item.release_year, selectedYear) &&
        matchesGenre(item._genres, selectedGenre) &&
        matchesLang(item.original_language, selectedLang)
    );
    return [...list].sort((a, b) => {
      if (selectedSort === 'rating') return Number(b.imdb_rating || b.tmdb_rating || 0) - Number(a.imdb_rating || a.tmdb_rating || 0);
      if (selectedSort === 'latest') return String(b.release_date || b.release_year || '').localeCompare(String(a.release_date || a.release_year || ''));
      if (selectedSort === 'boxoffice') return Number(b.revenue || 0) - Number(a.revenue || 0);
      return Number(b.popularity || 0) - Number(a.popularity || 0);
    });
  }, [normalizedItems, selectedYear, selectedGenre, selectedLang, selectedSort]);

  const curatedSections = useMemo(() => {
    return [
      { id: 'sec-2026', title: `2026 New ${badgeLabel} Releases`, items: normalizedItems.filter((i) => Number(i.release_year) === 2026).slice(0, 6), onSeeAll: () => applyFilter({ year: '2026', genre: 'All Genres', lang: 'all', sort: 'latest' }) },
      { id: 'sec-2025', title: '2025 Blockbusters & Hits', items: normalizedItems.filter((i) => Number(i.release_year) === 2025).slice(0, 6), onSeeAll: () => applyFilter({ year: '2025', genre: 'All Genres', lang: 'all', sort: 'trending' }) },
      { id: 'sec-scifi', title: 'Science Fiction & Fantasy', items: normalizedItems.filter((i) => matchesGenre(i._genres, 'Science Fiction')).slice(0, 6), onSeeAll: () => applyFilter({ year: 'all', genre: 'Science Fiction', lang: 'all', sort: 'trending' }) },
      { id: 'sec-horror', title: 'Horror & Supernatural', items: normalizedItems.filter((i) => matchesGenre(i._genres, 'Horror')).slice(0, 6), onSeeAll: () => applyFilter({ year: 'all', genre: 'Horror', lang: 'all', sort: 'trending' }) },
      { id: 'sec-comedy', title: 'Comedy & Entertainers', items: normalizedItems.filter((i) => matchesGenre(i._genres, 'Comedy')).slice(0, 6), onSeeAll: () => applyFilter({ year: 'all', genre: 'Comedy', lang: 'all', sort: 'trending' }) },
      { id: 'sec-action', title: 'Action & Thriller', items: normalizedItems.filter((i) => matchesGenre(i._genres, 'Action')).slice(0, 6), onSeeAll: () => applyFilter({ year: 'all', genre: 'Action', lang: 'all', sort: 'trending' }) },
    ].filter((s) => s.items.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalizedItems, badgeLabel]);

  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-amber-500/[0.08] via-amber-500/[0.02] to-transparent" />
      <div className="relative mx-auto max-w-7xl px-3.5 sm:px-4 py-7 sm:py-10 pb-16 space-y-7">
        <div className="space-y-2 border-b border-white/[0.08] pb-5">
          <span className="inline-block rounded-md bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-black">
            {badgeLabel} Hub
          </span>
          <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">{heading}</h1>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">{subtitle}</p>
        </div>

        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3.5 sm:p-5 backdrop-blur-xl space-y-3.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-zinc-400 mr-1">Year:</span>
            {YEAR_OPTIONS.map((yr) => (
              <button
                key={yr.key}
                type="button"
                onClick={() => applyFilter({ year: yr.key })}
                className={`cursor-pointer shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  selectedYear === yr.key ? 'bg-amber-400 text-black font-bold' : 'border border-white/10 bg-zinc-950/80 text-zinc-300 hover:border-white/25'
                }`}
              >
                {yr.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-zinc-400 mr-1">Genre:</span>
            {GENRE_OPTIONS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => applyFilter({ genre: g })}
                className={`cursor-pointer shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  selectedGenre === g ? 'bg-amber-400 text-black font-bold' : 'border border-white/10 bg-zinc-950/80 text-zinc-300 hover:border-white/25'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-white/10">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {LANG_OPTIONS.map((l) => (
                <button
                  key={l.key}
                  type="button"
                  onClick={() => applyFilter({ lang: l.key })}
                  className={`cursor-pointer shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    selectedLang === l.key ? 'border border-amber-400/60 bg-amber-400/15 text-amber-300' : 'border border-white/10 bg-zinc-950/80 text-zinc-300 hover:border-white/25'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5">
              <label htmlFor="hub-sort" className="text-xs font-semibold text-zinc-400">Sort:</label>
              <select
                id="hub-sort"
                value={selectedSort}
                onChange={(e) => applyFilter({ sort: e.target.value })}
                className="rounded-lg border border-white/15 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
              >
                {SORT_OPTIONS.map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </select>

              {isFiltered && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="cursor-pointer rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </section>

        {isFiltered ? (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
                Filtered Results ({filteredItems.length})
              </h2>
            </div>

            {filteredItems.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-8 text-center space-y-3">
                <p className="text-xs sm:text-sm text-zinc-300">No {badgeLabel.toLowerCase()} titles matched this filter.</p>
                <button type="button" onClick={resetFilters} className="cursor-pointer rounded-xl bg-amber-400 px-5 py-2 text-xs font-extrabold text-black">
                  View All {badgeLabel}
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:gap-5 sm:grid-cols-3 md:grid-cols-6">
                  {filteredItems.slice(0, visibleCount).map((item) => (
                    <TitleCard key={item.id} item={item} badgeLabel={badgeLabel} onWatchTrailer={handleWatchTrailer} isLoading={loadingId === item.id} />
                  ))}
                </div>
                {visibleCount < filteredItems.length && (
                  <div className="pt-4 text-center">
                    <button type="button" onClick={() => setVisibleCount((p) => p + 24)} className="cursor-pointer rounded-xl border border-white/15 bg-zinc-900 px-6 py-2.5 text-xs font-bold text-white hover:border-amber-400">
                      Load More ({filteredItems.length - visibleCount} remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        ) : (
          <div className="space-y-12">
            {curatedSections.map((section) => (
              <section key={section.id} className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">{section.title}</h2>
                  <button type="button" onClick={section.onSeeAll} className="cursor-pointer text-xs font-bold text-amber-400 hover:underline shrink-0">
                    See All &rarr;
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:gap-5 sm:grid-cols-3 md:grid-cols-6">
                  {section.items.map((item) => (
                    <TitleCard key={`${section.id}-${item.id}`} item={item} badgeLabel={badgeLabel} onWatchTrailer={handleWatchTrailer} isLoading={loadingId === item.id} />
                  ))}
                </div>
              </section>
            ))}

            <section className="space-y-4 pt-4 border-t border-white/10">
              <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">Explore All {badgeLabel}</h2>
              <div className="grid grid-cols-2 gap-3 sm:gap-5 sm:grid-cols-3 md:grid-cols-6">
                {normalizedItems.slice(0, visibleCount).map((item) => (
                  <TitleCard key={`all-${item.id}`} item={item} badgeLabel={badgeLabel} onWatchTrailer={handleWatchTrailer} isLoading={loadingId === item.id} />
                ))}
              </div>
              {visibleCount < normalizedItems.length && (
                <div className="pt-4 text-center">
                  <button type="button" onClick={() => setVisibleCount((p) => p + 24)} className="cursor-pointer rounded-xl border border-white/15 bg-zinc-900 px-6 py-2.5 text-xs font-bold text-white hover:border-amber-400">
                    Load More ({normalizedItems.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {activeTrailer && (
        <div onClick={() => setActiveTrailer(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-3 sm:p-5 backdrop-blur-xl">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-4xl overflow-hidden rounded-2xl border border-amber-400/30 bg-zinc-950 shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3.5 py-3 sm:px-5">
              <h3 className="text-xs sm:text-base font-bold text-white line-clamp-1">{activeTrailer.title} — Official Trailer</h3>
              <div className="flex shrink-0 items-center gap-3">
                <Link href={`/title/${activeTrailer.slug}`} className="text-[11px] sm:text-xs font-bold text-amber-400 hover:underline">Open Page &rarr;</Link>
                <button type="button" onClick={() => setActiveTrailer(null)} className="cursor-pointer rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-bold text-zinc-100 hover:bg-amber-400 hover:text-zinc-950">✕ Close</button>
              </div>
            </div>
            <div className="relative aspect-video w-full bg-black">
              <iframe
                src={
                  activeTrailer.youtubeKey
                    ? `https://www.youtube.com/embed/${activeTrailer.youtubeKey}?autoplay=1&rel=0`
                    : `https://www.youtube.com/embed?listType=search&list=${encodeURIComponent(activeTrailer.searchQuery)}&autoplay=1`
                }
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
