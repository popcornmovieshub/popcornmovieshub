import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSupabaseServer } from '../../../lib/supabaseServer';
import PersonFilmography from '../../../components/PersonFilmography';

function tmdbFetch(url, key) {
  const isBearer = String(key).length > 45;
  const finalUrl = isBearer
    ? url
    : `${url}${url.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(key)}`;
  const headers = isBearer ? { Authorization: `Bearer ${key}` } : {};
  return fetch(finalUrl, { headers, next: { revalidate: 86400 } });
}

function parsePersonSlug(slug) {
  const raw = decodeURIComponent(String(slug || ''));
  const idMatch = raw.match(/-(\d+)$/);
  const personId = idMatch ? Number(idMatch[1]) : null;
  const cleanedName = raw
    .replace(/-(undefined|null|\d+)$/i, '')
    .replace(/-/g, ' ')
    .trim();
  return { personId, cleanedName };
}

function calculateAge(birthday, deathday) {
  if (!birthday) return null;
  const start = new Date(birthday);
  const end = deathday ? new Date(deathday) : new Date();
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  let age = end.getFullYear() - start.getFullYear();
  const m = end.getMonth() - start.getMonth();
  if (m < 0 || (m === 0 && end.getDate() < start.getDate())) age--;
  return age > 0 ? age : null;
}

async function fetchPersonDetails(slug) {
  const apiKey =
    process.env.TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY ||
    process.env.TMDB_ACCESS_TOKEN ||
    process.env.TMDB_READ_ACCESS_TOKEN;

  if (!apiKey) return null;

  const { personId, cleanedName } = parsePersonSlug(slug);
  let resolvedId = personId;

  try {
    if (!resolvedId && cleanedName) {
      const sRes = await tmdbFetch(
        `https://api.themoviedb.org/3/search/person?query=${encodeURIComponent(cleanedName)}`,
        apiKey
      );
      if (sRes.ok) {
        const sJson = await sRes.json();
        resolvedId = sJson.results?.[0]?.id || null;
      }
    }

    if (!resolvedId) return null;

    const res = await tmdbFetch(
      `https://api.themoviedb.org/3/person/${resolvedId}?append_to_response=combined_credits,images`,
      apiKey
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const person = await fetchPersonDetails(slug);

  if (!person) {
    return { title: 'Celebrity Profile Not Found' };
  }

  const canonicalUrl = `https://popcornmovieshub.vercel.app/person/${slug}`;
  const ogImg = person.profile_path
    ? `https://image.tmdb.org/t/p/w780${person.profile_path}`
    : undefined;

  return {
    title: `${person.name} — Movies, Web Series, Biography & Filmography`,
    description:
      person.biography?.slice(0, 160) ||
      `Explore ${person.name}'s complete list of movies, web series, upcoming releases, biography, and career highlights on PopcornMoviesHub.`,
    alternates: { canonical: canonicalUrl },
    robots: { index: true, follow: true },
    openGraph: {
      title: `${person.name} | PopcornMoviesHub`,
      description: person.biography?.slice(0, 160) || '',
      images: ogImg ? [ogImg] : [],
    },
  };
}

export default async function PersonProfilePage({ params }) {
  const { slug } = await params;
  const person = await fetchPersonDetails(slug);

  if (!person) {
    notFound();
  }

  const rawCast = person.combined_credits?.cast || [];
  const rawCrew = person.combined_credits?.crew || [];

  const normalizedMap = new Map();

  for (const item of rawCast) {
    const title = item.title || item.name;
    if (!title) continue;
    const mediaType = item.media_type === 'tv' ? 'tv' : 'movie';
    const releaseDate = item.release_date || item.first_air_date || '';
    const year = releaseDate ? String(releaseDate).slice(0, 4) : '';
    const key = `cast-${mediaType}-${item.id}`;
    if (!normalizedMap.has(key)) {
      normalizedMap.set(key, {
        uid: key,
        tmdbId: Number(item.id),
        title,
        character: item.character || '',
        job: '',
        roleGroup: 'cast',
        mediaType,
        releaseDate,
        year,
        rating: Number(item.vote_average || 0),
        popularity: Number(item.popularity || 0),
        posterPath: item.poster_path || null,
      });
    }
  }

  for (const item of rawCrew) {
    const title = item.title || item.name;
    if (!title) continue;
    const mediaType = item.media_type === 'tv' ? 'tv' : 'movie';
    const releaseDate = item.release_date || item.first_air_date || '';
    const year = releaseDate ? String(releaseDate).slice(0, 4) : '';
    const key = `crew-${mediaType}-${item.id}-${item.job || 'crew'}`;
    if (!normalizedMap.has(key)) {
      normalizedMap.set(key, {
        uid: key,
        tmdbId: Number(item.id),
        title,
        character: '',
        job: item.job || item.department || 'Crew',
        roleGroup: 'crew',
        mediaType,
        releaseDate,
        year,
        rating: Number(item.vote_average || 0),
        popularity: Number(item.popularity || 0),
        posterPath: item.poster_path || null,
      });
    }
  }

  const allCredits = Array.from(normalizedMap.values()).sort((a, b) =>
    String(b.releaseDate || '0000').localeCompare(String(a.releaseDate || '0000'))
  );

  // Match credits with our Supabase media_items so internal links work seamlessly
  const uniqueTmdbIds = Array.from(new Set(allCredits.map((c) => c.tmdbId).filter(Boolean))).slice(
    0,
    150
  );

  const localSlugByTmdbId = new Map();
  if (uniqueTmdbIds.length > 0) {
    const supabase = getSupabaseServer();
    const { data: localRows } = await supabase
      .from('media_items')
      .select('tmdb_id, slug')
      .in('tmdb_id', uniqueTmdbIds);

    for (const row of localRows || []) {
      if (row.tmdb_id && row.slug) {
        localSlugByTmdbId.set(Number(row.tmdb_id), row.slug);
      }
    }
  }

  const enrichedCredits = allCredits.map((c) => ({
    ...c,
    localSlug: localSlugByTmdbId.get(c.tmdbId) || null,
  }));

  // Top "Known For" unique titles sorted by popularity & rating
  const knownForSeen = new Set();
  const knownFor = [...enrichedCredits]
    .filter((c) => c.posterPath)
    .sort((a, b) => b.popularity - a.popularity)
    .filter((c) => {
      const k = `${c.mediaType}-${c.tmdbId}`;
      if (knownForSeen.has(k)) return false;
      knownForSeen.add(k);
      return true;
    })
    .slice(0, 6);

  const profilePhotos = (person.images?.profiles || []).slice(0, 8);
  const age = calculateAge(person.birthday, person.deathday);
  const knownForNames = knownFor
    .slice(0, 4)
    .map((k) => k.title)
    .join(', ');

  const faqs = [
    {
      q: `What movies and web series is ${person.name} best known for?`,
      a: knownForNames
        ? `${person.name} is widely recognized for notable roles and work in ${knownForNames}.`
        : `${person.name} has appeared in multiple acclaimed films and television productions.`,
    },
    {
      q: `When and where was ${person.name} born?`,
      a: person.birthday
        ? `${person.name} was born on ${person.birthday}${person.place_of_birth ? ` in ${person.place_of_birth}` : ''}${age ? ` (${person.deathday ? `aged ${age}` : `age ${age}`})` : ''}.`
        : `Official birth details for ${person.name} are updated as verified biographical records become available.`,
    },
    {
      q: `How many movies and shows has ${person.name} worked on?`,
      a: `${person.name} has ${enrichedCredits.length} credited projects across movies, web series, and behind-the-scenes productions listed on PopcornMoviesHub.`,
    },
    {
      q: `What is ${person.name}'s primary profession in the film industry?`,
      a: `${person.name} is primarily known for ${person.known_for_department || 'Acting'} in cinema and streaming series.`,
    },
  ];

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: person.name,
      image: person.profile_path
        ? `https://image.tmdb.org/t/p/w780${person.profile_path}`
        : undefined,
      birthDate: person.birthday || undefined,
      birthPlace: person.place_of_birth || undefined,
      jobTitle: person.known_for_department || 'Actor',
      description: person.biography?.slice(0, 300) || undefined,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.a,
        },
      })),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10 pb-16 space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
        <Link href="/" className="hover:text-amber-400 transition-colors">Home</Link>
        <span>/</span>
        <span>Celebrities</span>
        <span>/</span>
        <span className="text-zinc-200 font-medium">{person.name}</span>
      </nav>

      {/* Celebrity Hero & Biography */}
      <section className="rounded-2xl border border-white/10 bg-zinc-900/65 p-6 sm:p-8">
        <div className="flex flex-col md:flex-row gap-7 items-start">
          <div className="w-44 sm:w-52 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-zinc-800 shadow-2xl aspect-[2/3]">
            {person.profile_path ? (
              <img
                src={`https://image.tmdb.org/t/p/w500${person.profile_path}`}
                alt={person.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-4xl font-black text-zinc-500">
                {person.name?.[0] || '?'}
              </div>
            )}
          </div>

          <div className="flex-1 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-amber-400 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide text-black">
                  {person.known_for_department || 'Celebrity'}
                </span>
                <span className="rounded-md border border-white/15 bg-zinc-950 px-2.5 py-1 text-xs font-medium text-zinc-300">
                  {enrichedCredits.length} Credits
                </span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
                {person.name}
              </h1>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {person.birthday && (
                <div className="rounded-xl border border-white/10 bg-zinc-950/80 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Born
                  </p>
                  <p className="mt-1 text-xs sm:text-sm font-semibold text-white">
                    {person.birthday}
                    {age ? ` (${person.deathday ? `aged ${age}` : `Age ${age}`})` : ''}
                  </p>
                </div>
              )}

              {person.place_of_birth && (
                <div className="rounded-xl border border-white/10 bg-zinc-950/80 p-3.5 sm:col-span-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Place of Birth
                  </p>
                  <p className="mt-1 text-xs sm:text-sm font-semibold text-white line-clamp-1">
                    {person.place_of_birth}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-amber-400">
                Biography
              </h2>
              <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-line line-clamp-6">
                {person.biography ||
                  `${person.name} is a prominent figure in ${person.known_for_department || 'entertainment'}, recognized for notable work across feature films and streaming series.`}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Known For Grid */}
      {knownFor.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
            Known For
          </h2>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {knownFor.map((item) => {
              const card = (
                <div className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900/70 hover:border-amber-400/60 transition-all h-full">
                  <div className="relative aspect-[2/3] overflow-hidden bg-zinc-800">
                    <img
                      src={`https://image.tmdb.org/t/p/w500${item.posterPath}`}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    {item.rating > 0 && (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/85 px-2 py-0.5 text-xs font-bold text-amber-400">
                        <svg className="h-3 w-3 fill-amber-400" viewBox="0 0 24 24">
                          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                        </svg>
                        {Number(item.rating).toFixed(1)}
                      </span>
                    )}
                  </div>
                  <div className="p-3 space-y-0.5">
                    <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-zinc-400 line-clamp-1">
                      {item.character ? `as ${item.character}` : item.job || item.year}
                    </p>
                  </div>
                </div>
              );

              if (item.localSlug) {
                return (
                  <Link key={`kf-${item.uid}`} href={`/title/${item.localSlug}`}>
                    {card}
                  </Link>
                );
              }
              return <div key={`kf-${item.uid}`}>{card}</div>;
            })}
          </div>
        </section>
      )}

      {/* Interactive Filmography */}
      <PersonFilmography personName={person.name} credits={enrichedCredits} />

      {/* Celebrity Photos */}
      {profilePhotos.length > 1 && (
        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
            Photos ({profilePhotos.length})
          </h2>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 md:grid-cols-8">
            {profilePhotos.map((img, i) => (
              <div
                key={`${img.file_path}-${i}`}
                className="overflow-hidden rounded-xl border border-white/10 bg-zinc-900 aspect-[2/3]"
              >
                <img
                  src={`https://image.tmdb.org/t/p/w300${img.file_path}`}
                  alt={`${person.name} portrait ${i + 1}`}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Unique Celebrity FAQs */}
      <section className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 sm:p-8 space-y-4">
        <h2 className="text-xl font-bold text-white border-l-4 border-amber-400 pl-3">
          Frequently Asked Questions About {person.name}
        </h2>
        <div className="divide-y divide-white/10">
          {faqs.map((faq, idx) => (
            <details key={idx} className="group py-3.5" open={idx < 2}>
              <summary className="cursor-pointer list-none flex items-center justify-between gap-4 text-sm sm:text-base font-semibold text-white group-hover:text-amber-400">
                <span>{faq.q}</span>
                <svg
                  className="h-4 w-4 shrink-0 text-amber-400 transition-transform group-open:rotate-45"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </summary>
              <p className="mt-2 text-xs sm:text-sm text-zinc-300 leading-relaxed">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
