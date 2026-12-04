import Link from 'next/link';
import { getBornTodayCelebrities, toPersonSlug } from '../lib/bornToday';

export default async function BornTodaySection() {
  const { dateLabel, people } = await getBornTodayCelebrities();

  if (!people || people.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
            Born Today
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-3 py-1 text-xs font-semibold text-amber-400">
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span>{dateLabel}</span>
          </span>
        </div>

        <Link
          href="/celebs"
          className="inline-flex items-center gap-1 text-xs font-bold text-amber-400 hover:underline"
        >
          <span>All Celebrities</span>
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
        {people.map((person) => (
          <Link
            key={`born-${person.id}`}
            href={`/person/${toPersonSlug(person.name, person.id)}`}
            className="group flex flex-col items-center text-center rounded-2xl border border-white/10 bg-zinc-900/60 p-4 hover:border-amber-400/60 transition-all"
          >
            <div className="relative h-24 w-24 sm:h-28 sm:w-28 overflow-hidden rounded-full border-2 border-white/15 group-hover:border-amber-400 transition-colors bg-zinc-800 shadow-lg">
              {person.profilePath ? (
                <img
                  src={`https://image.tmdb.org/t/p/w300${person.profilePath}`}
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
                {person.isToday
                  ? person.age
                    ? person.isDeceased
                      ? `Born ${person.birthLabel}`
                      : `Turns ${person.age} Today`
                    : 'Birthday Today'
                  : person.birthLabel}
              </p>

              {person.topWork && (
                <p className="text-[11px] text-zinc-400 line-clamp-1">{person.topWork}</p>
              )}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
