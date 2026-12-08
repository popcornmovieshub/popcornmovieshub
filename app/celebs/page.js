import Link from 'next/link';
import { unstable_cache } from 'next/cache';
import { getSupabaseServer } from '../../lib/supabaseServer';
import BornTodaySection from '../../components/BornTodaySection';

export const revalidate = 3600;

function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
}

function parseJsonArray(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function detectIndustry(rawLang) {
  const l = String(rawLang || '').toLowerCase().trim();
  if (l === 'hi' || l === 'hindi') return 'bollywood';
  if (['te', 'ta', 'ml', 'kn', 'telugu', 'tamil', 'malayalam', 'kannada'].includes(l)) {
    return 'south';
  }
  if (l === 'en' || l === 'english') return 'hollywood';
  return 'global';
}

export const metadata = {
  title: 'Popular Bollywood, South & Hollywood Actors, Actresses & Directors | PopcornMoviesHub',
  description:
    'See celebrities born today and browse top Bollywood, South Indian, Hollywood, and global actors, actresses, and directors with complete filmographies.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/celebs' },
  robots: { index: true, follow: true },
};

const getCategorizedCelebs = unstable_cache(
  async () => {
    const supabase = getSupabaseServer();
    const { data: rows } = await supabase
      .from('media_items')
      .select('title, original_language, popularity, cast_data, cast_members, crew_data')
      .order('popularity', { ascending: false, nullsFirst: false })
      .limit(450);

    const buckets = {
      bollywood: new Map(),
      south: new Map(),
      hollywood: new Map(),
      global: new Map(),
    };
    const seenOverall = new Set();

    for (const row of rows || []) {
      const industry = detectIndustry(row.original_language);
      const targetMap = buckets[industry];

      const primaryCast = parseJsonArray(row.cast_data);
      const secondaryCast = parseJsonArray(row.cast_members);
      const castList = (primaryCast.length > 0 ? primaryCast : secondaryCast).slice(0, 6);
      const directors = parseJsonArray(row.crew_data)
        .filter((c) => c?.job === 'Director')
        .slice(0, 1);

      for (const person of [...castList, ...directors]) {
        const pid = Number(person?.id || person?.person_id || person?.tmdb_id);
        const pname = person?.name || person?.full_name || person?.original_name;
        if (!pid || !pname) continue;

        if (targetMap.has(pid)) {
          const existing = targetMap.get(pid);
          existing.creditsCount += 1;
          if (!existing.profilePath && person.profile_path) {
            existing.profilePath = person.profile_path;
          }
          continue;
        }

        if (seenOverall.has(pid)) continue;
        seenOverall.add(pid);

        targetMap.set(pid, {
          id: pid,
          name: pname,
          profilePath: person.profile_path || null,
          department: person.job === 'Director' ? 'Director' : 'Acting',
          knownFor: row.title || '',
          creditsCount: 1,
        });
      }
    }

    const sortCelebs = (map, limit) =>
      Array.from(map.values())
        .sort((a, b) => {
          const photoDiff = (b.profilePath ? 1 : 0) - (a.profilePath ? 1 : 0);
          if (photoDiff !== 0) return photoDiff;
          return b.creditsCount - a.creditsCount;
        })
        .slice(0, limit);

    return {
      bollywood: sortCelebs(buckets.bollywood, 48),
      south: sortCelebs(buckets.south, 48),
      hollywood: sortCelebs(buckets.hollywood, 48),
      global: sortCelebs(buckets.global, 24),
    };
  },
  ['celebs-directory-v2'],
  { revalidate: 3600 }
);

function CelebGridSection({ id, title, subtitle, people }) {
  if (!people || people.length === 0) return null;

  return (
    <section id={id} className="space-y-4 scroll-mt-24">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
          {title}
        </h2>
        {subtitle && <span className="text-xs text-zinc-400">{subtitle}</span>}
      </div>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 md:grid-cols-6">
        {people.map((person) => (
          <Link
            key={person.id}
            href={`/person/${toPersonSlug(person.name, person.id)}`}
            prefetch={false}
            className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900/65 hover:border-amber-400/60 transition-all"
          >
            <div className="aspect-[2/3] overflow-hidden bg-zinc-800">
              {person.profilePath ? (
                <img
                  src={`https://image.tmdb.org/t/p/w342${person.profilePath}`}
                  alt={person.name}
                  loading="lazy"
                  decoding="async"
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
  );
}

export default async function CelebsHubPage() {
  const { bollywood, south, hollywood, global } = await getCategorizedCelebs();
  const allTopCelebs = [...bollywood, ...south, ...hollywood, ...global];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Popular Bollywood, South & Hollywood Celebrities',
    url: 'https://popcornmovieshub.vercel.app/celebs',
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: allTopCelebs.slice(0, 50).map((c, idx) => ({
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

      <div className="space-y-4 border-b border-white/10 pb-6">
        <span className="inline-block rounded-md bg-amber-400 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide text-black">
          Celebrity Directory ({allTopCelebs.length}+ Stars)
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
          Popular Actors, Actresses &amp; Directors
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
          Explore verified biographies, upcoming releases, and complete Bollywood, South Indian, and Hollywood filmographies.
        </p>

        {/* Quick Jump Pills */}
        <div className="flex flex-wrap gap-2 pt-1">
          <a
            href="#bollywood-stars"
            className="rounded-full border border-white/15 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-zinc-200 hover:border-amber-400 hover:text-amber-400"
          >
            Bollywood ({bollywood.length})
          </a>
          <a
            href="#south-stars"
            className="rounded-full border border-white/15 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-zinc-200 hover:border-amber-400 hover:text-amber-400"
          >
            South Indian ({south.length})
          </a>
          <a
            href="#hollywood-stars"
            className="rounded-full border border-white/15 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-zinc-200 hover:border-amber-400 hover:text-amber-400"
          >
            Hollywood ({hollywood.length})
          </a>
          {global.length > 0 && (
            <a
              href="#global-stars"
              className="rounded-full border border-white/15 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-zinc-200 hover:border-amber-400 hover:text-amber-400"
            >
              Korean &amp; Global ({global.length})
            </a>
          )}
        </div>
      </div>

      {/* Born Today Section */}
      <BornTodaySection />

      {/* Categorized Industry Grids */}
      <CelebGridSection
        id="bollywood-stars"
        title="Popular Bollywood Actors & Directors"
        subtitle="Top Hindi cinema & web series stars"
        people={bollywood}
      />

      <CelebGridSection
        id="south-stars"
        title="Popular South Indian Stars"
        subtitle="Telugu, Tamil, Malayalam & Kannada cinema"
        people={south}
      />

      <CelebGridSection
        id="hollywood-stars"
        title="Popular Hollywood Celebrities"
        subtitle="Top English movie & series stars"
        people={hollywood}
      />

      <CelebGridSection
        id="global-stars"
        title="Korean & Global Stars"
        subtitle="International cinema & K-drama favorites"
        people={global}
      />
    </div>
  );
}
