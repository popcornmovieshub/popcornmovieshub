'use client';

import { useState } from 'react';
import Link from 'next/link';

const TABS = [
  { code: 'all', label: 'All Winners' },
  { code: 'bollywood', label: 'Bollywood' },
  { code: 'hollywood', label: 'Hollywood' },
  { code: 'south', label: 'South Indian' },
];

export default function AwardsWinnersClient({ winners = [] }) {
  const [selectedIndustry, setSelectedIndustry] = useState('all');

  const filtered =
    selectedIndustry === 'all'
      ? winners
      : winners.filter((w) => w.industry === selectedIndustry);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10 pb-16 space-y-8">
      {/* Header Banner */}
      <section className="rounded-2xl border border-amber-400/25 bg-gradient-to-br from-zinc-900 via-zinc-900 to-amber-950/20 p-6 sm:p-8 space-y-4">
        <div className="space-y-2">
          <span className="inline-block rounded-md bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-black">
            2026 Awards Spotlight
          </span>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
            2026 Celebrity Award Winners &amp; Honorees
          </h1>
          <p className="max-w-3xl text-xs sm:text-sm leading-relaxed text-zinc-300">
            Celebrating the standout actors, actresses, and directors across Bollywood, Hollywood, and South Indian cinema honored at major 2026 film and television awards.
          </p>
        </div>

        {/* Industry Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          {TABS.map((tab) => (
            <button
              key={tab.code}
              type="button"
              onClick={() => setSelectedIndustry(tab.code)}
              className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition-colors ${
                selectedIndustry === tab.code
                  ? 'bg-amber-400 text-black'
                  : 'border border-white/15 bg-zinc-950/80 text-zinc-300 hover:border-amber-400/60 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Winners Grid */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((winner) => (
          <Link
            key={`${winner.tmdbId}-${winner.category}`}
            href={`/person/${winner.slug}`}
            className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-zinc-900/75 p-4 hover:border-amber-400/60 transition-all"
          >
            {/* Celebrity Portrait */}
            <div className="h-24 w-20 sm:h-28 sm:w-22 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-zinc-800">
              {winner.photoUrl ? (
                <img
                  src={winner.photoUrl}
                  alt={winner.name}
                  loading="lazy"
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-lg font-black text-amber-400">
                  {winner.name?.[0] || '★'}
                </div>
              )}
            </div>

            {/* Award & Work Details */}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded bg-amber-400/15 border border-amber-400/35 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-amber-400">
                  {winner.awardCeremony}
                </span>
              </div>

              <h2 className="text-base sm:text-lg font-black text-white group-hover:text-amber-400 transition-colors line-clamp-1">
                {winner.name}
              </h2>

              <p className="text-xs font-bold text-amber-300 line-clamp-1">
                {winner.category}
              </p>

              <p className="text-xs text-zinc-400 line-clamp-1">
                For: <span className="font-semibold text-zinc-200">{winner.winningTitle}</span>
              </p>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
