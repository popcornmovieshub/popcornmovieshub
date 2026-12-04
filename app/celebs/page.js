import Link from 'next/link';
import { getSupabaseServer } from '../../lib/supabaseServer';
import BornTodaySection from '../../components/BornTodaySection';

function tmdbFetch(url, key) {
  const isBearer = String(key).length > 45;
  const finalUrl = isBearer
    ? url
    : `${url}${url.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(key)}`;
  const headers = isBearer ? { Authorization: `Bearer ${key}` } : {};
  return fetch(finalUrl, { headers, next: { revalidate: 86400 } });
}

function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
}

export const metadata = {
  title: 'Popular Actors, Actresses & Directors — Born Today & Filmography | PopcornMoviesHub',
  description:
    'See celebrities born today and browse trending Bollywood, South Indian, and Hollywood actors, actresses, and directors with complete filmographies.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/celebs' },
  robots: { index: true, follow: true },
};

async function getTrendingPeople() {
  const apiKey =
    process.env.TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY ||
    process.env.TMDB_ACCESS_TOKEN ||
    process.env.TMDB_READ_ACCESS_TOKEN;

  const peopleMap = new Map();

  if (apiKey) {
    try {
      const [p1, p2] = await Promise.all([
        tmdbFetch('https://api.themoviedb.org/3/person/popular?page=1', apiKey).then((r) =>
          r.ok ? r.json() : null
        ),
        tmdbFetch('https://api.themoviedb.org/3/person/popular?page=2', apiKey).then((r) =>
          r.ok ? r.json() : null
        ),
      ]);

      for (const person of [...(p1?.results || []), ...(p2?.results || [])]) {
        if (!person?.id || !person?.name || peopleMap.has(Number(person.id))) continue;
        const knownFor = (person.known_for || [])
          .map((k) => k.title || k.name)
          .filter(Boolean)
          .slice(0, 2)
          .join(', ');

        peopleMap.set(Number(person.id), {
          id: Number(person.id),
          name: person.name,
          profilePath: person.profile_path || null,
          department: person.known_for_department || 'Acting',
          knownFor,
        });
      }
    } catch {}
  }

  const supabase = getSupabaseServer();
  const { data: rows } = await supabase
    .from('media_items')
    .select('title, cast_data, crew_data')
    .order('popularity', { ascending: false, nullsFirst: false })
    .limit(40);

  for (const row of rows || []) {
    const localPeople = [
      ...(Array.isArray(row.cast_data) ? row.cast_data.slice(0, 4) : []),
      ...(Array.isArray(row.crew_data) ? row.crew_data.slice(0, 1) : []),
    ];
    for (const p of localPeople) {
      if (!p?.id || !p?.name || peopleMap.has(Number(p.id))) continue;
      peopleMap.set(Number(p.id), {
        id: Number(p.id),
        name: p.name,
        profilePath: p.profile_path || null,
        department: p.job || 'Acting',
        knownFor: row.title || '',
      });
    }
  }

  return Array.from(peopleMap.values()).slice(0, 48);
}

export default async function CelebsHubPage() {
  const celebs = await getTrendingPeople();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Popular Celebrities, Actors & Directors',
    url: 'https://popcornmovieshub.vercel.app/celebs',
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: celebs.slice(0, 20).map((c, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: `https://popcornmovieshub.vercel.app/person/${toPersonSlug(c.name, c.id)}`,
        name: c.name,
      })),
    },
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10 pb-16 space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="space-y-2 border-b border-white/10 pb-6">
        <span className="inline-block rounded-md bg-amber-400 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide text-black">
          Celebrity Directory
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
          Popular Actors, Actresses &amp; Directors
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
          Explore verified biographies, upcoming releases, and complete movie and web series filmographies.
        </p>
      </div>

      {/* Born Today Section */}
      <BornTodaySection />

      {/* Trending Celebrities Grid */}
      <section className="space-y-4">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
          Trending Celebrities
        </h2>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-6">
          {celebs.map((person) => (
            <Link
              key={person.id}
              href={`/person/${toPersonSlug(person.name, person.id)}`}
              className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900/65 hover:border-amber-400/60 transition-all"
            >
              <div className="aspect-[2/3] overflow-hidden bg-zinc-800">
                {person.profilePath ? (
                  <img
                    src={`https://image.tmdb.org/t/p/w500${person.profilePath}`}
                    alt={person.name}
                    loading="lazy"
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-3xl font-black text-zinc-500">
                    {person.name?.[0] || '?'}
                  </div>
                )}
              </div>
              <div className="p-3 space-y-1">
                <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                  {person.name}
                </h3>
                <p className="text-[11px] font-medium text-amber-400/90">{person.department}</p>
                {person.knownFor && (
                  <p className="text-[11px] text-zinc-400 line-clamp-1">{person.knownFor}</p>
                )}
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
