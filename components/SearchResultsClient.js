'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

function resolvePoster(item) {
  const raw = item?.poster_url || item?.poster_path;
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

function getTypeLabel(category) {
  if (category === 'tv_show') return 'TV Show';
  if (category === 'series') return 'Web Series';
  return 'Movie';
}

function MediaCard({ item }) {
  const poster = resolvePoster(item);
  const rating = Number(item?.imdb_rating || item?.tmdb_rating || 0);

  return (
    <Link
      href={`/title/${item.slug}`}
      className="group flex flex-col space-y-2.5 transition-transform duration-300 hover:-translate-y-1.5"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl bg-zinc-900 ring-1 ring-white/10 group-hover:ring-amber-400/75 group-hover:shadow-2xl group-hover:shadow-amber-500/15 transition-all duration-300">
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

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 to-transparent" />

        {rating > 0 && (
          <span className="absolute top-2.5 right-2.5 rounded-md border border-white/15 bg-black/75 px-2 py-0.5 text-xs font-extrabold text-amber-400 backdrop-blur-md">
            &#9733; {rating.toFixed(1)}
          </span>
        )}
      </div>

      <div className="space-y-0.5 px-0.5">
        <h3 className="text-sm font-bold text-zinc-100 group-hover:text-amber-400 transition-colors line-clamp-1">
          {item.title}
        </h3>
        <p className="text-xs text-zinc-400 line-clamp-1">
          {item.release_year || 'TBA'} &bull; {getTypeLabel(item._category || item.media_type)}
        </p>
      </div>
    </Link>
  );
}

function CelebCard({ person }) {
  const imgSrc = person.profilePath
    ? person.profilePath.startsWith('http')
      ? person.profilePath
      : `https://image.tmdb.org/t/p/w500${person.profilePath}`
    : null;

  return (
    <Link
      href={`/person/${toPersonSlug(person.name, person.id)}`}
      className="group flex flex-col space-y-2.5 transition-transform duration-300 hover:-translate-y-1.5"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl bg-zinc-900 ring-1 ring-white/10 group-hover:ring-amber-400/75 group-hover:shadow-2xl group-hover:shadow-amber-500/15 transition-all duration-300">
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={person.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-950 text-3xl font-black text-zinc-500">
            {person.name?.[0] || '?'}
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 to-transparent" />
        <span className="absolute top-2.5 left-2.5 rounded-md border border-white/15 bg-black/70 px-2 py-0.5 text-[10px] font-bold text-amber-400 backdrop-blur-md">
          {person.department}
        </span>
      </div>

      <div className="space-y-0.5 px-0.5">
        <h3 className="text-sm font-bold text-zinc-100 group-hover:text-amber-400 transition-colors line-clamp-1">
          {person.name}
        </h3>
        {person.knownFor && (
          <p className="text-xs text-zinc-400 line-clamp-1">{person.knownFor}</p>
        )}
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
  const [inputVal, setInputVal] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState('all');

  const allCombined = [...movies, ...series, ...tvShows];
  const totalResults = allCombined.length + celebs.length;

  const tabs = [
    { id: 'all', label: `All (${totalResults})` },
    { id: 'movies', label: `Movies (${movies.length})` },
    { id: 'series', label: `Web Series (${series.length})` },
    { id: 'tv_shows', label: `TV Shows (${tvShows.length})` },
    { id: 'celebs', label: `Celebrities (${celebs.length})` },
  ];

  function handleSearchSubmit(e) {
    e.preventDefault();
    const trimmed = inputVal.trim();
    setActiveTab('all');
    if (trimmed) {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/search');
    }
  }

  return (
    <div className="relative min-h-screen">
      {/* Subtle Ambient Spotlight Glow */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-amber-500/[0.08] via-amber-500/[0.02] to-transparent" />

      <div className="relative mx-auto max-w-7xl px-4 pt-7 pb-16 space-y-8">
        {/* Search Header & Input */}
        <div className="flex flex-col gap-5 border-b border-white/[0.08] pb-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="space-y-1">
              <span className="inline-block text-[11px] font-extrabold uppercase tracking-widest text-amber-400">
                Search Catalog
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {initialQuery ? `Results for “${initialQuery}”` : 'Search Movies, Series & Celebrities'}
              </h1>
            </div>

            <form onSubmit={handleSearchSubmit} className="flex w-full md:w-96 gap-2">
              <input
                type="text"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                placeholder="Search title, actor, director..."
                className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs sm:text-sm text-white placeholder-zinc-500 backdrop-blur-md focus:border-amber-400/70 focus:bg-zinc-900 focus:outline-none transition-colors"
              />
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-4 py-2 text-xs sm:text-sm font-extrabold text-zinc-950 hover:bg-amber-300 transition-colors"
              >
                Search
              </button>
            </form>
          </div>

          {initialQuery && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                    activeTab === tab.id
                      ? 'bg-amber-400 text-zinc-950 shadow-sm'
                      : 'border border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Empty Query -> Trending Fallback */}
        {!initialQuery ? (
          <section className="space-y-4">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
              Trending Right Now
            </h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {trendingFallback.map((item) => (
                <MediaCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        ) : totalResults === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] py-16 px-6 text-center space-y-3">
            <h2 className="text-lg font-bold text-white">No matches found for “{initialQuery}”</h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Try a different spelling or explore our full catalog on the Browse page.
            </p>
            <Link
              href="/browse"
              className="inline-block rounded-xl bg-amber-400 px-5 py-2 text-xs font-extrabold text-zinc-950 hover:bg-amber-300"
            >
              Open Browse Hub
            </Link>
          </div>
        ) : (
          <div className="space-y-10">
            {(activeTab === 'all' || activeTab === 'movies') && movies.length > 0 && (
              <section className="space-y-4">
                <h2 className="text-xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
                  Movies ({movies.length})
                </h2>
                <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {movies.map((item) => (
                    <MediaCard key={item.id} item={item} />
                  ))}
                </div>
              </section>
            )}

            {(activeTab === 'all' || activeTab === 'series') && series.length > 0 && (
              <section className="space-y-4">
                <h2 className="text-xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
                  Web Series ({series.length})
                </h2>
                <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {series.map((item) => (
                    <MediaCard key={item.id} item={item} />
                  ))}
                </div>
              </section>
            )}

            {(activeTab === 'all' || activeTab === 'tv_shows') && tvShows.length > 0 && (
              <section className="space-y-4">
                <h2 className="text-xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
                  TV Shows ({tvShows.length})
                </h2>
                <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {tvShows.map((item) => (
                    <MediaCard key={item.id} item={item} />
                  ))}
                </div>
              </section>
            )}

            {(activeTab === 'all' || activeTab === 'celebs') && celebs.length > 0 && (
              <section className="space-y-4">
                <h2 className="text-xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
                  Celebrities ({celebs.length})
                </h2>
                <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {celebs.map((person) => (
                    <CelebCard key={person.id} person={person} />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
