'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';

const DEPT_TABS = [
  { code: 'all', label: 'All Celebrities' },
  { code: 'acting', label: 'Actors & Actresses' },
  { code: 'directing', label: 'Directors & Creators' },
];

function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
}

export default function CelebsDirectoryClient({ celebs = [] }) {
  const [query, setQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return celebs.filter((p) => {
      if (q && !String(p.name || '').toLowerCase().includes(q)) return false;
      const d = String(p.department || '').toLowerCase();
      if (deptFilter === 'acting' && !d.includes('act')) return false;
      if (deptFilter === 'directing' && !d.includes('direct') && !d.includes('creat')) {
        return false;
      }
      return true;
    });
  }, [celebs, query, deptFilter]);

  return (
    <section className="space-y-6">
      {/* Header & Filter Controls */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
            Trending Celebrities
          </h2>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
            {DEPT_TABS.map((tab) => (
              <button
                key={tab.code}
                type="button"
                onClick={() => setDeptFilter(tab.code)}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                  deptFilter === tab.code
                    ? 'bg-amber-400 text-zinc-950 shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Instant Name Search */}
        <div className="relative w-full md:w-72">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by actor or director..."
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs sm:text-sm text-white placeholder-zinc-500 backdrop-blur-md focus:border-amber-400/70 focus:bg-zinc-900 focus:outline-none transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 hover:text-white"
            >
              &times;
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] py-12 px-6 text-center space-y-2">
          <p className="text-sm font-bold text-white">No matching celebrities found</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setDeptFilter('all');
            }}
            className="rounded-lg bg-amber-400 px-4 py-1.5 text-xs font-extrabold text-zinc-950"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {filtered.map((person) => (
            <Link
              key={person.id}
              href={`/person/${toPersonSlug(person.name, person.id)}`}
              className="group flex flex-col space-y-2.5 transition-transform duration-300 hover:-translate-y-1.5"
            >
              <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl bg-zinc-900 ring-1 ring-white/10 group-hover:ring-amber-400/75 group-hover:shadow-2xl group-hover:shadow-amber-500/15 transition-all duration-300">
                {person.profilePath ? (
                  <img
                    src={
                      person.profilePath.startsWith('http')
                        ? person.profilePath
                        : `https://image.tmdb.org/t/p/w500${person.profilePath}`
                    }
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
          ))}
        </div>
      )}
    </section>
  );
}
