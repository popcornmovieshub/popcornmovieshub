import Link from 'next/link';

export const metadata = {
  title: 'Celebs — Trending Actors, Directors & Born Today',
  description:
    'Explore popular Bollywood, South Indian, and Hollywood actors and directors, birthdays today, biographies, and complete filmographies.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/celebs' },
  robots: { index: true, follow: true },
};

function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
}

async function getTrendingPeople() {
  const apiKey = process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY;
  if (!apiKey) return [];

  try {
    const [p1Res, p2Res] = await Promise.all([
      fetch(`https://api.themoviedb.org/3/person/popular?api_key=${apiKey}&page=1`, {
        next: { revalidate: 21600 },
      }),
      fetch(`https://api.themoviedb.org/3/trending/person/week?api_key=${apiKey}`, {
        next: { revalidate: 21600 },
      }),
    ]);

    const p1 = p1Res.ok ? await p1Res.json() : { results: [] };
    const p2 = p2Res.ok ? await p2Res.json() : { results: [] };

    const seen = new Set();
    const combined = [];
    for (const person of [...(p2.results || []), ...(p1.results || [])]) {
      if (!person?.id || seen.has(person.id)) continue;
      seen.add(person.id);
      combined.push(person);
    }
    return combined.slice(0, 30);
  } catch {
    return [];
  }
}

export default async function CelebsPage() {
  const people = await getTrendingPeople();
  const bornSpotlight = people.slice(0, 10);
  const trendingList = people.slice(0, 24);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-12">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
          Celebrities, Actors &amp; Directors
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400">
          Click any star to view their full biography, social media, awards, and complete filmography.
        </p>
      </div>

      {/* Born Today & Star Spotlight */}
      <section id="born-today" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
            Star Spotlight &amp; Birthdays
          </h2>
          <span className="text-xs text-zinc-400">
            {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-5">
          {bornSpotlight.map((person) => {
            const knownFor = (person.known_for || [])
              .map((k) => k.title || k.name)
              .filter(Boolean)
              .slice(0, 2)
              .join(', ');

            return (
              <Link
                key={person.id}
                href={`/person/${toPersonSlug(person.name, person.id)}`}
                className="group flex flex-col items-center text-center rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4 hover:border-amber-400/60 transition-all"
              >
                <div className="h-28 w-28 sm:h-32 sm:w-32 overflow-hidden rounded-full border-2 border-zinc-700 group-hover:border-amber-400 transition-colors bg-zinc-800">
                  {person.profile_path ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w300${person.profile_path}`}
                      alt={person.name}
                      loading="lazy"
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-zinc-500">
                      {person.name?.[0] || '?'}
                    </div>
                  )}
                </div>
                <h3 className="mt-3 text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                  {person.name}
                </h3>
                <p className="text-[11px] text-amber-400/90 font-medium">
                  {person.known_for_department || 'Acting'}
                </p>
                {knownFor && (
                  <p className="mt-1 text-[11px] text-zinc-400 line-clamp-1">{knownFor}</p>
                )}
              </Link>
            );
          })}
        </div>
      </section>

      {/* Trending People */}
      <section id="trending" className="space-y-4">
        <h2 className="text-xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
          Most Popular &amp; Trending People
        </h2>

        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {trendingList.map((person, idx) => (
            <Link
              key={person.id}
              href={`/person/${toPersonSlug(person.name, person.id)}`}
              className="group flex flex-col items-center text-center rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-3.5 hover:border-amber-400/60 transition-all"
            >
              <div className="relative h-24 w-24 overflow-hidden rounded-full border-2 border-zinc-700 group-hover:border-amber-400 bg-zinc-800">
                {person.profile_path ? (
                  <img
                    src={`https://image.tmdb.org/t/p/w300${person.profile_path}`}
                    alt={person.name}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xl font-bold text-zinc-500">
                    {person.name?.[0] || '?'}
                  </div>
                )}
              </div>
              <span className="mt-2 rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                Rank #{idx + 1}
              </span>
              <h3 className="mt-1.5 text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                {person.name}
              </h3>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
