'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

function resolvePoster(raw) {
  if (!raw) return null;
  if (raw.startsWith('http')) return raw;
  return `https://image.tmdb.org/t/p/w500${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
}

function MediaResultCard({ item }) {
  const poster = resolvePoster(item.poster_url || item.poster_path);
  const rating = item.imdb_rating || item.tmdb_rating;
  const badgeText =
    item._category === 'tv_show'
      ? 'TV Show'
      : item._category === 'series'
      ? 'Web Series'
      : 'Movie';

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
          {badgeText}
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

export default function SearchResultsClient({
  initialQuery = '',
  movies = [],
  series = [],
  tvShows = [],
  celebs = [],
  trendingFallback = [],
}) {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState('all');

  const totalTitles = movies.length + series.length + tvShows.length;
  const totalResults = totalTitles + celebs.length;

  function handleSearchSubmit(e) {
    e.preventDefault();
    const trimmed = searchInput.trim();
    setActiveTab('all');
    if (!trimmed) {
      router.push('/search');
      return;
    }
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  const tabs = [
    { key: 'all', label: `All (${totalResults})` },
    { key: 'movies', label: `Movies (${movies.length})` },
    { key: 'series', label: `Web Series (${series.length})` },
    { key: 'tv', label: `TV Shows (${tvShows.length})` },
    { key: 'celebs', label: `Celebrities (${celebs.length})` },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10 pb-16 space-y-8">
      {/* Search Header & Refine Input */}
      <section className="rounded-2xl border border-white/10 bg-zinc-900/70 p-5 sm:p-7 space-y-4">
        <div className="space-y-1">
          <span className="inline-block rounded-md bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wide text-black">
            Search Catalog
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            {initialQuery
              ? `Search Results for "${initialQuery}"`
              : 'Search Movies, Web Series, TV Shows & Celebrities'}
          </h1>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5 max-w-2xl">
          <div className="relative flex-1">
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Type a movie, web series, reality show, or actor name..."
              className="w-full rounded-xl border border-white/15 bg-zinc-950 py-2.5 pl-4 pr-10 text-sm text-white placeholder-zinc-500 focus:border-amber-400 focus:outline-none"
            />
            <svg
              className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </div>

          <button
            type="submit"
            className="rounded-xl bg-amber-400 px-6 py-2.5 text-xs sm:text-sm font-extrabold text-black hover:bg-amber-300 transition-colors"
          >
            Search
          </button>
        </form>

        {/* Category Filter Tabs */}
        {initialQuery && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  activeTab === t.key
                    ? 'bg-amber-400 text-black'
                    : 'border border-white/10 bg-zinc-950 text-zinc-300 hover:border-white/25'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* No Query State: Show Trending Suggestions */}
      {!initialQuery && trendingFallback.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
            Trending Searches Today
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {trendingFallback.map((item) => (
              <MediaResultCard key={`trend-${item.id}`} item={item} />
            ))}
          </div>
        </section>
      )}

      {/* Empty Search Results State */}
      {initialQuery && totalResults === 0 && (
        <section className="rounded-2xl border border-white/10 bg-zinc-900/60 p-8 sm:p-10 text-center space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-white">
            No exact matches found for &ldquo;{initialQuery}&rdquo;
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto">
            Check the spelling or browse our separate hubs for Movies, Web Series, TV Shows, and Celebrities.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <Link
              href="/movies"
              className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-black hover:bg-amber-300"
            >
              Browse Movies
            </Link>
            <Link
              href="/series"
              className="rounded-xl border border-white/15 bg-zinc-950 px-4 py-2 text-xs font-bold text-white hover:border-amber-400"
            >
              Browse Web Series
            </Link>
            <Link
              href="/tv-shows"
              className="rounded-xl border border-white/15 bg-zinc-950 px-4 py-2 text-xs font-bold text-white hover:border-amber-400"
            >
              Browse TV Shows
            </Link>
            <Link
              href="/celebs"
              className="rounded-xl border border-white/15 bg-zinc-950 px-4 py-2 text-xs font-bold text-white hover:border-amber-400"
            >
              Browse Celebrities
            </Link>
          </div>
        </section>
      )}

      {/* Celebrities Section */}
      {initialQuery && (activeTab === 'all' || activeTab === 'celebs') && celebs.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
            Celebrities &amp; Directors ({celebs.length})
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {celebs.map((person) => (
              <Link
                key={`celeb-${person.id}`}
                href={`/person/${toPersonSlug(person.name, person.id)}`}
                className="group flex flex-col items-center text-center rounded-2xl border border-white/10 bg-zinc-900/60 p-4 hover:border-amber-400/60 transition-all"
              >
                <div className="h-24 w-24 overflow-hidden rounded-full border-2 border-white/15 group-hover:border-amber-400 transition-colors bg-zinc-800">
                  {person.profilePath ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w300${person.profilePath}`}
                      alt={person.name}
                      loading="lazy"
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-2xl font-black text-zinc-500">
                      {person.name?.[0] || '?'}
                    </div>
                  )}
                </div>
                <h3 className="mt-3 text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                  {person.name}
                </h3>
                <p className="text-[11px] font-medium text-amber-400/90 mt-0.5">
                  {person.department}
                </p>
                {person.knownFor && (
                  <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">{person.knownFor}</p>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Movies Section */}
      {initialQuery && (activeTab === 'all' || activeTab === 'movies') && movies.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
            Movies ({movies.length})
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {movies.map((item) => (
              <MediaResultCard key={`mov-${item.id}`} item={item} />
            ))}
          </div>
        </section>
      )}

      {/* Web Series Section */}
      {initialQuery && (activeTab === 'all' || activeTab === 'series') && series.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
            Web Series ({series.length})
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {series.map((item) => (
              <MediaResultCard key={`ser-${item.id}`} item={item} />
            ))}
          </div>
        </section>
      )}

      {/* TV & Reality Shows Section */}
      {initialQuery && (activeTab === 'all' || activeTab === 'tv') && tvShows.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
            TV &amp; Reality Shows ({tvShows.length})
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {tvShows.map((item) => (
              <MediaResultCard key={`tv-${item.id}`} item={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
