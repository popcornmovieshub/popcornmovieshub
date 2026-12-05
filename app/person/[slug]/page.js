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

function isSelfOrTalkAppearance(item) {
  const charLower = String(item?.character || '').toLowerCase();
  const titleLower = String(item?.title || item?.name || '').toLowerCase();
  const genreIds = Array.isArray(item?.genre_ids) ? item.genre_ids : [];
  // TMDB Talk (10767) or News (10763)
  if (genreIds.includes(10767) || genreIds.includes(10763)) return true;
  if (
    charLower === 'self' ||
    charLower.startsWith('self -') ||
    charLower.includes('(archive footage)')
  ) {
    return true;
  }
  const talkKeywords = ['tonight show', 'late show', 'late night', 'kapil sharma', 'koffee with karan'];
  return talkKeywords.some((kw) => titleLower.includes(kw));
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
        isTalkOrSelf: isSelfOrTalkAppearance(item),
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
        isTalkOrSelf: false,
      });
    }
  }

  const allCredits = Array.from(normalizedMap.values()).sort((a, b) =>
    String(b.releaseDate || '0000').localeCompare(String(a.releaseDate || '0000'))
  );

  // Match credits with Supabase media_items so internal links work seamlessly
  const uniqueTmdbIds = Array.from(new Set(allCredits.map((c) => c.tmdbId).filter(Boolean))).slice(
    0,
    180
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

  // Top "Known For" scripted movies & web series (excluding talk shows / self appearances)
  const knownForSeen = new Set();
  const scriptedWithPosters = enrichedCredits.filter((c) => c.posterPath && !c.isTalkOrSelf);
  const poolForKnownFor =
    scriptedWithPosters.length >= 4
      ? scriptedWithPosters
      : enrichedCredits.filter((c) => c.posterPath);

  const knownFor = [...poolForKnownFor]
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
    <div className="relative min-h-screen">
      {/* Subtle Ambient Spotlight Glow */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-amber-500/[0.08] via-amber-500/[0.02] to-transparent" />

      <div className="relative mx-auto max-w-7xl px-4 pt-7 pb-16 space-y-10">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        {/* Breadcrumb */}
        <nav className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
          <Link href="/" className="hover:text-amber-400 transition-colors">
            Home
          </Link>
          <span>/</span>
          <Link href="/celebs" className="hover:text-amber-400 transition-colors">
            Celebrities
          </Link>
          <span>/</span>
          <span className="text-zinc-200 font-medium">{person.name}</span>
        </nav>

        {/* Celebrity Hero & Biography */}
        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6 sm:p-8 backdrop-blur-md">
          <div className="flex flex-col md:flex-row gap-7 items-start">
            <div className="w-44 sm:w-52 shrink-0 overflow-hidden rounded-2xl ring-1 ring-white/15 bg-zinc-900 shadow-2xl shadow-black/70 aspect-[2/3]">
              {person.profile_path ? (
