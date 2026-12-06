'use client';

import { useState } from 'react';
import Link from 'next/link';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'bollywood', label: 'Bollywood' },
  { id: 'south', label: 'South' },
  { id: 'hollywood', label: 'Hollywood' },
  { id: 'others', label: 'Others' },
];

function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
}

function resolveProfileImg(path) {
  if (!path) return null;
  return path.startsWith('http')
    ? path
    : `https://image.tmdb.org/t/p/w300${path.startsWith('/') ? '' : '/'}${path}`;
}

export default function BornTodayClient({ dateLabel, byIndustry = {} }) {
  const [activeTab, setActiveTab] = useState('all');

  const currentPeople = Array.isArray(byIndustry[activeTab]) ? byIndustry[activeTab] : [];
  const activeTabLabel = TABS.find((t) => t.id === activeTab)?.label || 'this category';

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
            Born Today
          </h2>

          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-semibold text-amber-400 backdrop-blur-md">
            <span>{dateLabel}</span>
          </span>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                  activeTab === tab.id
                    ? 'bg-amber-400 text-zinc-950 shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <Link href="/celebs" className="text-xs font-extrabold text-amber-400 hover:underline">
          All Celebrities &rarr;
        </Link>
      </div>

      {currentPeople.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] py-8 px-5 text-center space-y-2.5">
          <p className="text-xs sm:text-sm text-zinc-400">
            No {activeTabLabel} celebrity birthdays recorded on {dateLabel}.
          </p>
          {activeTab !== 'all' && (
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className="cursor-pointer rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-zinc-950 hover:bg-amber-300"
            >
              View All Today&apos;s Birthdays
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
          {currentPeople.slice(0, 6).map((person) => {
            const imgSrc = resolveProfileImg(person.profilePath);
            return (
              <Link
                key={`born-${activeTab}-${person.id}`}
                href={`/person/${toPersonSlug(person.name, person.id)}`}
                className="group flex flex-col items-center text-center rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 hover:border-amber-400/60 hover:bg-white/[0.04] transition-all duration-300 hover:-translate-y-1"
              >
                <div className="relative h-24 w-24 sm:h-28 sm:w-28 overflow-hidden rounded-full ring-2 ring-white/15 group-hover:ring-amber-400 transition-all bg-zinc-800 shadow-lg">
                  {imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={person.name}
                      loading="lazy"
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-2xl font-black text-zinc-500">
                      {person.name?.[0] || '?'}
                    </div>
                  )}
                </div>

                <div className="mt-3 space-y-1 w-full">
                  <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                    {person.name}
                  </h3>

                  <p className="text-[11px] font-semibold text-amber-400">
                    {person.age
                      ? person.isDeceased
                        ? `Born ${person.birthLabel}`
                        : `Turns ${person.age} Today`
                      : person.birthLabel}
                  </p>

                  {person.topWork && (
                    <p className="text-[11px] text-zinc-400 line-clamp-1">{person.topWork}</p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
