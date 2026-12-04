'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function PersonFilmography({ personName, credits = [] }) {
  const [tab, setTab] = useState('all');
  const [showAll, setShowAll] = useState(false);

  if (!credits.length) return null;

  const movieCredits = credits.filter((c) => c.roleGroup === 'cast' && c.mediaType === 'movie');
  const tvCredits = credits.filter((c) => c.roleGroup === 'cast' && c.mediaType === 'tv');
  const crewCredits = credits.filter((c) => c.roleGroup === 'crew');

  const tabs = [
    { key: 'all', label: `All Credits (${credits.length})` },
    ...(movieCredits.length > 0 ? [{ key: 'movies', label: `Movies (${movieCredits.length})` }] : []),
    ...(tvCredits.length > 0 ? [{ key: 'tv', label: `Web Series & TV (${tvCredits.length})` }] : []),
    ...(crewCredits.length > 0 ? [{ key: 'crew', label: `Directing & Crew (${crewCredits.length})` }] : []),
  ];

  const activeList =
    tab === 'movies'
      ? movieCredits
      : tab === 'tv'
      ? tvCredits
      : tab === 'crew'
      ? crewCredits
      : credits;

  const visibleList = showAll ? activeList : activeList.slice(0, 16);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
          {personName} Filmography
        </h2>

        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                setShowAll(false);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === t.key
                  ? 'bg-amber-400 text-black'
                  : 'border border-white/10 bg-zinc-900 text-zinc-300 hover:border-white/25'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/60">
        {visibleList.map((item) => {
          const content = (
            <div className="flex items-center justify-between gap-4 p-3.5 sm:p-4 hover:bg-white/[0.03] transition-colors">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="h-16 w-11 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-zinc-800">
                  {item.posterPath ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w200${item.posterPath}`}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-zinc-500">
                      {item.mediaType === 'tv' ? 'TV' : 'FILM'}
                    </div>
                  )}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-white group-hover:text-amber-400 line-clamp-1">
                      {item.title}
                    </h3>
                    <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-zinc-300">
                      {item.mediaType === 'tv' ? 'Series' : 'Movie'}
                    </span>
                    {item.localSlug && (
                      <span className="rounded border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                        Full Details
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-zinc-400 line-clamp-1">
                    {item.roleGroup === 'crew'
                      ? item.job || 'Crew'
                      : item.character
                      ? `as ${item.character}`
                      : 'Cast'}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                {item.rating > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-zinc-950 px-2.5 py-1 text-xs font-bold text-amber-400">
                    <svg className="h-3 w-3 fill-amber-400" viewBox="0 0 24 24">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                    {Number(item.rating).toFixed(1)}
                  </span>
                )}
                <span className="w-12 text-right text-xs font-semibold text-zinc-400">
                  {item.year || 'TBA'}
                </span>
              </div>
            </div>
          );

          if (item.localSlug) {
            return (
              <Link key={item.uid} href={`/title/${item.localSlug}`} className="group block">
                {content}
              </Link>
            );
          }

          return (
            <div key={item.uid} className="block">
              {content}
            </div>
          );
        })}
      </div>

      {activeList.length > 16 && (
        <div>
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="rounded-lg border border-white/15 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-amber-400/60 hover:text-amber-400 transition-colors"
          >
            {showAll ? 'Show Fewer Credits' : `Show All ${activeList.length} Credits`}
          </button>
        </div>
      )}
    </section>
  );
}
