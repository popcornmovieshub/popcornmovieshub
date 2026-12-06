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
            Born Today &amp; Star Spotlight
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-semibold text-amber-400 backdrop-blur-md">
            <span>{dateLabel}</span>
          </span>
        </div>

        <Link
          href="/celebs"
          className="text-xs font-extrabold text-amber-400 hover:underline"
        >
          All Celebrities &rarr;
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
        {people.map((person) => {
          const imgSrc = person.profilePath
            ? person.profilePath.startsWith('http')
              ? person.profilePath
              : `https://image.tmdb.org/t/p/w300${person.profilePath}`
            : null;

          return (
            <Link
              key={`born-${person.id}`}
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
    </section>
  );
}
