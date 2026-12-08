import { cache } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSupabaseServer } from '../../../lib/supabaseServer';
import { getHubCatalog, getTodayIstIso } from '../../../lib/catalogQueries';

export const revalidate = 86400;

function extractPersonId(slug) {
  const match = String(slug || '').match(/-(\d+)$/);
  if (match) return Number(match[1]);
  if (/^\d+$/.test(String(slug || ''))) return Number(slug);
  return null;
}

function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
}

function toTitleSlug(title, year, id) {
  const clean = String(title || 'title')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return year ? `${clean}-${year}-${id}` : `${clean}-${id}`;
}

function resolveTmdbImg(path, size = 'w500') {
  if (!path) return null;
  if (String(path).startsWith('http')) return path;
  return `https://image.tmdb.org/t/p/${size}${path.startsWith('/') ? path : `/${path}`}`;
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

function calculateAge(birthday, deathday) {
  if (!birthday) return null;
  const birth = new Date(birthday);
  if (Number.isNaN(birth.getTime())) return null;
  const end = deathday ? new Date(deathday) : new Date();
  let age = end.getFullYear() - birth.getFullYear();
  const m = end.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && end.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

function formatBirthMonth(birthday) {
  if (!birthday) return null;
  const d = new Date(birthday);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString('en-US', { month: 'long' });
}

function formatFullDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function tmdbFetch(url, key) {
  const isBearer = String(key).length > 45;
  const finalUrl = isBearer
    ? url
    : `${url}${url.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(key)}`;
  const headers = isBearer ? { Authorization: `Bearer ${key}` } : {};
  return fetch(finalUrl, {
    headers,
    next: { revalidate: 86400 },
    signal: AbortSignal.timeout(4500),
  });
}

async function fetchWikipediaExtract(name) {
  if (!name) return null;
  try {
    const encoded = encodeURIComponent(String(name).trim().replace(/\s+/g, '_'));
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encoded}`,
      {
        headers: {
          'User-Agent': 'PopcornMoviesHub/1.0 (https://popcornmovieshub.vercel.app)',
          Accept: 'application/json',
        },
        next: { revalidate: 86400 },
        signal: AbortSignal.timeout(3000),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.type === 'disambiguation' || !data?.extract) return null;
    return String(data.extract).trim();
  } catch {
    return null;
  }
}

const getPersonBundle = cache(async (personId) => {
  if (!personId) return null;

  const apiKey =
    process.env.TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY ||
    process.env.TMDB_ACCESS_TOKEN ||
    process.env.TMDB_READ_ACCESS_TOKEN;

  let tmdbPerson = null;
  if (apiKey) {
    try {
      const res = await tmdbFetch(
        `https://api.themoviedb.org/3/person/${personId}?append_to_response=combined_credits,external_ids`,
        apiKey
      );
      if (res.ok) {
        tmdbPerson = await res.json();
      }
    } catch {}
  }

  // Fallback: check local Supabase catalog if TMDB key is unavailable or rate-limited
  const catalog = await getHubCatalog();
  const supabase = getSupabaseServer();
  const { data: dbRows } = await supabase
    .from('media_items')
    .select(
      'id, tmdb_id, slug, title, media_type, poster_path, release_date, release_year, imdb_rating, tmdb_rating, popularity, original_language, cast_data, cast_members, crew_data'
    )
    .order('popularity', { ascending: false, nullsFirst: false })
    .limit(500);

  let fallbackName = tmdbPerson?.name || null;
  let fallbackProfile = tmdbPerson?.profile_path || null;
  let fallbackDept = tmdbPerson?.known_for_department || 'Acting';
  const localCredits = [];
  const relatedStarsMap = new Map();

  for (const row of dbRows || []) {
    const castArr = parseJsonArray(row.cast_data).length
      ? parseJsonArray(row.cast_data)
      : parseJsonArray(row.cast_members);
    const crewArr = parseJsonArray(row.crew_data);

    const matchedCast = castArr.find(
      (c) => Number(c?.id || c?.person_id || c?.tmdb_id) === Number(personId)
    );
    const matchedCrew = crewArr.find(
      (c) => Number(c?.id || c?.person_id || c?.tmdb_id) === Number(personId)
    );

    if (matchedCast || matchedCrew) {
      const hit = matchedCast || matchedCrew;
      if (!fallbackName && hit?.name) fallbackName = hit.name;
      if (!fallbackProfile && hit?.profile_path) fallbackProfile = hit.profile_path;
      if (matchedCrew?.job === 'Director') fallbackDept = 'Directing';

      localCredits.push({
        id: row.tmdb_id || row.id,
        dbSlug: row.slug,
        title: row.title,
        media_type: row.media_type === 'tv' || row.media_type === 'series' ? 'tv' : 'movie',
        poster_path: row.poster_path,
        release_date: row.release_date,
        release_year: row.release_year,
        vote_average: Number(row.imdb_rating || row.tmdb_rating || 0),
        popularity: Number(row.popularity || 0),
        role: matchedCast?.character || matchedCrew?.job || 'Actor',
      });

      // Collect co-stars for internal linking
      for (const co of castArr.slice(0, 6)) {
        const coId = Number(co?.id || co?.person_id || co?.tmdb_id);
        if (!coId || coId === Number(personId) || !co?.name || relatedStarsMap.has(coId)) continue;
        relatedStarsMap.set(coId, {
          id: coId,
          name: co.name,
          profilePath: co.profile_path || null,
          department: 'Acting',
          knownFor: row.title,
        });
      }
    }
  }

  // Fill remaining popular stars if fewer than 12 co-stars found
  if (relatedStarsMap.size < 12) {
    for (const row of (dbRows || []).slice(0, 60)) {
      const castArr = parseJsonArray(row.cast_data).length
        ? parseJsonArray(row.cast_data)
        : parseJsonArray(row.cast_members);
      for (const star of castArr.slice(0, 3)) {
        const sid = Number(star?.id || star?.person_id || star?.tmdb_id);
        if (!sid || sid === Number(personId) || !star?.name || !star?.profile_path || relatedStarsMap.has(sid)) {
          continue;
        }
        relatedStarsMap.set(sid, {
          id: sid,
          name: star.name,
          profilePath: star.profile_path,
          department: 'Acting',
          knownFor: row.title,
        });
        if (relatedStarsMap.size >= 12) break;
      }
      if (relatedStarsMap.size >= 12) break;
    }
  }

  if (!tmdbPerson && !fallbackName) return null;

  const personName = tmdbPerson?.name || fallbackName;
  const wikiExtract = await fetchWikipediaExtract(personName);

  // Build slug map from cached catalog so filmography items link directly to existing /title/[slug] pages
  const tmdbToDbSlug = new Map();
  for (const item of catalog || []) {
    if (item?.tmdb_id && item?.slug) {
      tmdbToDbSlug.set(Number(item.tmdb_id), item.slug);
    }
  }

  // Merge TMDB combined_credits + localCredits
  const creditMap = new Map();
  const rawCast = tmdbPerson?.combined_credits?.cast || [];
  const rawCrew = tmdbPerson?.combined_credits?.crew || [];

  for (const c of rawCast) {
    if (!c?.id) continue;
    const key = `${c.media_type || 'movie'}-${c.id}`;
    const rawDate = c.release_date || c.first_air_date || '';
    const yr = rawDate ? Number(String(rawDate).slice(0, 4)) : null;
    creditMap.set(key, {
      id: c.id,
      dbSlug: tmdbToDbSlug.get(Number(c.id)) || null,
      title: c.title || c.name || c.original_title || c.original_name,
      media_type: c.media_type === 'tv' ? 'tv' : 'movie',
      poster_path: c.poster_path || null,
      release_date: rawDate ? String(rawDate).slice(0, 10) : '',
      release_year: yr,
      vote_average: Number(c.vote_average || 0),
      vote_count: Number(c.vote_count || 0),
      popularity: Number(c.popularity || 0),
      role: c.character || 'Actor',
    });
  }

  for (const c of rawCrew) {
    if (!c?.id || !['Director', 'Creator', 'Writer', 'Producer'].includes(c.job)) continue;
    const key = `${c.media_type || 'movie'}-${c.id}`;
    if (creditMap.has(key)) continue;
    const rawDate = c.release_date || c.first_air_date || '';
    const yr = rawDate ? Number(String(rawDate).slice(0, 4)) : null;
    creditMap.set(key, {
      id: c.id,
      dbSlug: tmdbToDbSlug.get(Number(c.id)) || null,
      title: c.title || c.name || c.original_title || c.original_name,
      media_type: c.media_type === 'tv' ? 'tv' : 'movie',
      poster_path: c.poster_path || null,
      release_date: rawDate ? String(rawDate).slice(0, 10) : '',
      release_year: yr,
      vote_average: Number(c.vote_average || 0),
      vote_count: Number(c.vote_count || 0),
      popularity: Number(c.popularity || 0),
      role: c.job,
    });
  }

  for (const lc of localCredits) {
    const key = `${lc.media_type}-${lc.id}`;
    if (!creditMap.has(key)) {
      creditMap.set(key, lc);
    } else if (lc.dbSlug) {
      creditMap.get(key).dbSlug = lc.dbSlug;
    }
  }

  const allCredits = Array.from(creditMap.values()).filter((c) => c.title);

  return {
    id: Number(personId),
    name: personName,
    profilePath: tmdbPerson?.profile_path || fallbackProfile,
    department: tmdbPerson?.known_for_department || fallbackDept,
    birthday: tmdbPerson?.birthday || null,
    deathday: tmdbPerson?.deathday || null,
    placeOfBirth: tmdbPerson?.place_of_birth || null,
    biography: tmdbPerson?.biography || '',
    wikiExtract,
    alsoKnownAs: Array.isArray(tmdbPerson?.also_known_as)
      ? tmdbPerson.also_known_as.slice(0, 5)
      : [],
    imdbId: tmdbPerson?.imdb_id || tmdbPerson?.external_ids?.imdb_id || null,
    credits: allCredits,
    relatedStars: Array.from(relatedStarsMap.values()).slice(0, 12),
  };
});

function buildEditorialBioParagraphs(person, knownForTitles, upcomingTitles, debutYear) {
  const paragraphs = [];

  // Paragraph 1: Wikipedia summary or TMDB opening
  if (person.wikiExtract) {
    paragraphs.push(person.wikiExtract);
  } else if (person.biography) {
    const cleanBio = person.biography
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    paragraphs.push(...cleanBio.slice(0, 2));
  } else {
    paragraphs.push(
      `${person.name} is a noted ${person.department === 'Directing' ? 'filmmaker and director' : 'actor and screen performer'}${
        person.placeOfBirth ? ` born in ${person.placeOfBirth}` : ''
      }. Across ${person.credits.length} credited projects in cinema and television, ${person.name} has built a diverse body of work spanning multiple genres.`
    );
  }

  // Paragraph 2: Career milestones & Known For highlights
  const topNames = knownForTitles
    .slice(0, 4)
    .map((t) => `${t.title}${t.release_year ? ` (${t.release_year})` : ''}`);

  if (topNames.length > 0) {
    paragraphs.push(
      `${debutYear ? `Beginning their screen career around ${debutYear}, ` : ''}${person.name} gained widespread audience recognition through notable titles including ${topNames.join(', ')}. ${
        person.credits.length > 10
          ? `With over ${person.credits.length} credited appearances across feature films and series, their performances continue to attract strong viewer interest.`
          : ''
      }`.trim()
    );
  }

  // Paragraph 3: Upcoming projects or filmography summary
  if (upcomingTitles.length > 0) {
    const upNames = upcomingTitles
      .slice(0, 3)
      .map((u) => `${u.title}${u.release_year ? ` (${u.release_year})` : ''}`)
      .join(', ');
    paragraphs.push(
      `Looking ahead, ${person.name}'s upcoming slate includes ${upNames}. Explore the complete year-wise filmography, character roles, and verified ratings below.`
    );
  }

  return paragraphs;
}

function StarIcon({ className = 'h-3.5 w-3.5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const personId = extractPersonId(slug);
  const person = await getPersonBundle(personId);

  if (!person) {
    return { title: 'Celebrity Not Found | PopcornMoviesHub' };
  }

  const age = calculateAge(person.birthday, person.deathday);
  const knownFor = [...person.credits]
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 3)
    .map((c) => c.title)
    .join(', ');

  const canonicalUrl = `https://popcornmovieshub.vercel.app/person/${toPersonSlug(
    person.name,
    person.id
  )}`;
  const ogImg = resolveTmdbImg(person.profilePath, 'w500');

  const title = `${person.name} — Age, Biography, Upcoming Movies, Best Films & Filmography | PopcornMoviesHub`;
  const description = `Explore ${person.name}'s biography${
    age && !person.deathday ? `, age (${age})` : ''
  }${person.placeOfBirth ? `, birthplace (${person.placeOfBirth})` : ''}, upcoming projects, and complete filmography${
    knownFor ? ` including ${knownFor}` : ''
  }.`;

  return {
    title,
    description: description.slice(0, 165),
    alternates: { canonical: canonicalUrl },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description: description.slice(0, 165),
      images: ogImg ? [ogImg] : [],
    },
  };
}

export default async function PersonDetailPage({ params }) {
  const { slug } = await params;
  const personId = extractPersonId(slug);
  const person = await getPersonBundle(personId);

  if (!person) notFound();

  const todayIst = getTodayIstIso();
  const currentYear = Number(todayIst.slice(0, 4));
  const age = calculateAge(person.birthday, person.deathday);
  const birthMonth = formatBirthMonth(person.birthday);
  const formattedBirthday = formatFullDate(person.birthday);
  const formattedDeathday = formatFullDate(person.deathday);
  const profileImg = resolveTmdbImg(person.profilePath, 'w500');

  // Split credits into Upcoming, Known For, and Chronological Filmography
  const upcomingTitles = person.credits
    .filter(
      (c) =>
        (c.release_date && c.release_date > todayIst) ||
        (!c.release_date && c.release_year && c.release_year > currentYear)
    )
    .sort((a, b) => (a.release_date || '9999').localeCompare(b.release_date || '9999'));

  const releasedCredits = person.credits.filter(
    (c) => !upcomingTitles.some((u) => u.id === c.id && u.media_type === c.media_type)
  );

  const knownForTitles = [...releasedCredits]
    .sort((a, b) => {
      const scoreA = (a.dbSlug ? 50 : 0) + a.popularity + a.vote_average * 3;
      const scoreB = (b.dbSlug ? 50 : 0) + b.popularity + b.vote_average * 3;
      return scoreB - scoreA;
    })
    .slice(0, 8);

  const sortedFilmography = [...person.credits].sort((a, b) => {
    const yrA = a.release_year || 0;
    const yrB = b.release_year || 0;
    if (yrB !== yrA) return yrB - yrA;
    return b.popularity - a.popularity;
  });

  const validYears = sortedFilmography
    .map((c) => c.release_year)
    .filter((y) => y && y > 1920 && y <= currentYear);
  const debutYear = validYears.length > 0 ? Math.min(...validYears) : null;

  const bioParagraphs = buildEditorialBioParagraphs(
    person,
    knownForTitles,
    upcomingTitles,
    debutYear
  );

  const movieCount = person.credits.filter((c) => c.media_type === 'movie').length;
  const tvCount = person.credits.filter((c) => c.media_type === 'tv').length;

  const personFaqs = [
    {
      q: `What is ${person.name}'s age and date of birth?`,
      a: formattedBirthday
        ? `${person.name} was born on ${formattedBirthday}${
            person.deathday
              ? ` and passed away on ${formattedDeathday} at age ${age}.`
              : age !== null
              ? ` and is currently ${age} years old.`
              : '.'
          }`
        : `Official birth date details for ${person.name} are updated as verified records become available.`,
    },
    {
      q: `What are ${person.name}'s most famous movies and TV shows?`,
      a:
        knownForTitles.length > 0
          ? `${person.name} is best known for ${knownForTitles
              .slice(0, 5)
              .map((t) => `${t.title}${t.release_year ? ` (${t.release_year})` : ''}`)
              .join(', ')}.`
          : `${person.name} has appeared in ${person.credits.length} credited movies and series.`,
    },
    {
      q: `Where was ${person.name} born?`,
      a: person.placeOfBirth
        ? `${person.name} was born in ${person.placeOfBirth}.`
        : `Birthplace information for ${person.name} is currently being verified.`,
    },
    {
      q: `How many movies and TV shows has ${person.name} worked in?`,
      a: `${person.name} has ${person.credits.length} total screen credits, including ${movieCount} feature films and ${tvCount} television or web series.`,
    },
    {
      q: `Does ${person.name} have any upcoming movies or web series?`,
      a:
        upcomingTitles.length > 0
          ? `Yes, ${person.name}'s upcoming releases include ${upcomingTitles
              .slice(0, 4)
              .map((u) => `${u.title}${u.release_year ? ` (${u.release_year})` : ''}`)
              .join(', ')}.`
          : `No officially dated upcoming releases are currently listed for ${person.name}. Check back for new casting announcements.`,
    },
  ];

  const canonicalUrl = `https://popcornmovieshub.vercel.app/person/${toPersonSlug(
    person.name,
    person.id
  )}`;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: person.name,
      url: canonicalUrl,
      image: profileImg || undefined,
      jobTitle: person.department || 'Actor',
      birthDate: person.birthday || undefined,
      deathDate: person.deathday || undefined,
      birthPlace: person.placeOfBirth
        ? { '@type': 'Place', name: person.placeOfBirth }
        : undefined,
      description: bioParagraphs[0] || undefined,
      sameAs: person.imdbId ? [`https://www.imdb.com/name/${person.imdbId}/`] : undefined,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: personFaqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-3.5 sm:px-4 py-6 sm:py-10 pb-16 space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Breadcrumbs */}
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

      {/* Top Hero Profile Card */}
      <section className="rounded-3xl border border-white/10 bg-zinc-900/70 p-5 sm:p-8 shadow-2xl">
        <div className="flex flex-col md:flex-row gap-6 sm:gap-8 items-start">
          {/* Portrait */}
          <div className="w-40 sm:w-52 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-zinc-800 aspect-[2/3] shadow-xl">
            {profileImg ? (
              <img
                src={profileImg}
                alt={person.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-5xl font-black text-zinc-500">
                {person.name?.[0] || '?'}
              </div>
            )}
          </div>

          {/* Core Identity & Quick Facts */}
          <div className="flex-1 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-amber-400 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide text-black">
                  {person.department || 'Acting'}
                </span>
                <span className="rounded-md border border-white/15 bg-black/50 px-2.5 py-1 text-xs font-semibold text-zinc-200">
                  {person.credits.length} Credits
                </span>
                {birthMonth && (
                  <Link
                    href="/celebs"
                    className="rounded-md border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-400/20"
                  >
                    Born in {birthMonth}
                  </Link>
                )}
              </div>

              <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                <span className="bg-amber-400 text-black px-2 py-0.5 rounded-lg inline-block">
                  {person.name}
                </span>
              </h1>
            </div>

            {/* Personal Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 border-t border-white/10 pt-4 text-xs sm:text-sm">
              {formattedBirthday && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Born
                  </p>
                  <p className="mt-0.5 font-semibold text-white">
                    {formattedBirthday}{' '}
                    {age !== null && !person.deathday ? `(Age ${age})` : ''}
                  </p>
                </div>
              )}

              {formattedDeathday && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Died
                  </p>
                  <p className="mt-0.5 font-semibold text-white">
                    {formattedDeathday} {age !== null ? `(Age ${age})` : ''}
                  </p>
                </div>
              )}

              {person.placeOfBirth && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Place of Birth
                  </p>
                  <p className="mt-0.5 font-semibold text-white">{person.placeOfBirth}</p>
                </div>
              )}

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Career Span
                </p>
                <p className="mt-0.5 font-semibold text-white">
                  {debutYear ? `${debutYear} – Present` : `${movieCount} Movies, ${tvCount} Series`}
                </p>
              </div>

              {person.alsoKnownAs.length > 0 && (
                <div className="sm:col-span-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Also Known As
                  </p>
                  <p className="mt-0.5 text-zinc-300 line-clamp-1">
                    {person.alsoKnownAs.join(' • ')}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* IMDb-Style 2-Column Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT MAIN COLUMN (8 cols) */}
        <div className="lg:col-span-8 space-y-10">
          {/* Multi-Paragraph Mini Bio */}
          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
                Mini Bio &amp; Career Overview
              </h2>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Verified Profile
              </span>
            </div>

            <div className="space-y-3.5 text-sm sm:text-base text-zinc-300 leading-relaxed">
              {bioParagraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          </section>

          {/* Upcoming Projects (if any) */}
          {upcomingTitles.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
                Upcoming Movies &amp; Series ({upcomingTitles.length})
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {upcomingTitles.slice(0, 8).map((item) => {
                  const poster = resolveTmdbImg(item.poster_path, 'w342');
                  const href = item.dbSlug
                    ? `/title/${item.dbSlug}`
                    : `/title/${toTitleSlug(item.title, item.release_year, item.id)}`;

                  return (
                    <Link
                      key={`up-${item.media_type}-${item.id}`}
                      href={href}
                      prefetch={false}
                      className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900/70 hover:border-amber-400 transition-all"
                    >
                      <div className="aspect-[2/3] bg-zinc-800 overflow-hidden relative">
                        {poster ? (
                          <img
                            src={poster}
                            alt={item.title}
                            loading="lazy"
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs text-zinc-500">
                            {item.title}
                          </div>
                        )}
                        <span className="absolute top-2 left-2 rounded bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-black">
                          {item.release_date || item.release_year || 'Upcoming'}
                        </span>
                      </div>
                      <div className="p-3">
                        <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                          {item.title}
                        </h3>
                        <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                          {item.role}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* Known For (Top Rated / Popular) */}
          {knownForTitles.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
                  Known For
                </h2>
                <span className="text-xs text-zinc-400">Most acclaimed credits</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {knownForTitles.map((item) => {
                  const poster = resolveTmdbImg(item.poster_path, 'w342');
                  const href = item.dbSlug
                    ? `/title/${item.dbSlug}`
                    : `/title/${toTitleSlug(item.title, item.release_year, item.id)}`;

                  return (
                    <Link
                      key={`kf-${item.media_type}-${item.id}`}
                      href={href}
                      prefetch={false}
                      className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900/70 hover:border-amber-400 transition-all"
                    >
                      <div className="aspect-[2/3] bg-zinc-800 overflow-hidden relative">
                        {poster ? (
                          <img
                            src={poster}
                            alt={item.title}
                            loading="lazy"
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs text-zinc-500">
                            {item.title}
                          </div>
                        )}
                        {item.vote_average > 0 && (
                          <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-bold text-amber-400">
                            <StarIcon className="h-3 w-3" />
                            {item.vote_average.toFixed(1)}
                          </span>
                        )}
                      </div>
                      <div className="p-3">
                        <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                          {item.title}
                        </h3>
                        <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                          {item.release_year || '—'} • {item.role}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* Complete Chronological Filmography */}
          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
                Complete Filmography ({sortedFilmography.length})
              </h2>
              <span className="text-xs text-zinc-400">
                {movieCount} Movies &bull; {tvCount} TV / Web Series
              </span>
            </div>

            <div className="divide-y divide-white/[0.08]">
              {sortedFilmography.slice(0, 60).map((credit, idx) => {
                const href = credit.dbSlug
                  ? `/title/${credit.dbSlug}`
                  : `/title/${toTitleSlug(credit.title, credit.release_year, credit.id)}`;

                return (
                  <div
                    key={`filmo-${credit.media_type}-${credit.id}-${idx}`}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Link
                          href={href}
                          prefetch={false}
                          className="text-sm sm:text-base font-bold text-white hover:text-amber-400 transition-colors line-clamp-1"
                        >
                          {credit.title}
                        </Link>
                        <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-zinc-300">
                          {credit.media_type === 'tv' ? 'Series' : 'Movie'}
                        </span>
                      </div>
                      {credit.role && (
                        <p className="text-xs text-zinc-400 line-clamp-1 mt-0.5">
                          as {credit.role}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0 text-xs">
                      {credit.vote_average > 0 && (
                        <span className="inline-flex items-center gap-1 font-bold text-amber-400">
                          <StarIcon className="h-3 w-3" />
                          {credit.vote_average.toFixed(1)}
                        </span>
                      )}
                      <span className="w-12 text-right font-semibold text-zinc-300">
                        {credit.release_year || 'TBA'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Celebrity FAQs */}
          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-7 space-y-4">
            <h2 className="text-xl font-bold text-white border-l-4 border-amber-400 pl-3">
              Frequently Asked Questions About {person.name}
            </h2>
            <div className="divide-y divide-white/[0.08]">
              {personFaqs.map((faq, idx) => (
                <details key={idx} className="group py-3.5" open={idx < 2}>
                  <summary className="cursor-pointer list-none flex items-center justify-between gap-4 text-sm sm:text-base font-semibold text-white group-hover:text-amber-400">
                    <span>{faq.q}</span>
                    <span className="text-lg font-bold text-amber-400 transition-transform group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="mt-2 text-xs sm:text-sm text-zinc-300 leading-relaxed">{faq.a}</p>
                </details>
              ))}
            </div>
          </section>
        </div>

        {/* RIGHT SIDEBAR: IMDb-Style "More to explore" & "Editorial lists" (4 cols) */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-20">
          {/* More to Explore */}
          <div className="rounded-2xl border border-white/[0.08] bg-zinc-900/60 p-5 space-y-4">
            <h2 className="text-lg font-bold text-white border-l-4 border-amber-400 pl-3">
              More to Explore
            </h2>

            <div className="space-y-2.5">
              <Link
                href={`/year/${currentYear}`}
                className="block rounded-xl border border-white/10 bg-black/40 p-3.5 hover:border-amber-400 transition-colors"
              >
                <p className="text-xs sm:text-sm font-bold text-white">
                  The Most Popular Movies of {currentYear}
                </p>
                <p className="text-[11px] font-semibold text-amber-400 mt-1">
                  See the full list &rarr;
                </p>
              </Link>

              <Link
                href="/upcoming"
                className="block rounded-xl border border-white/10 bg-black/40 p-3.5 hover:border-amber-400 transition-colors"
              >
                <p className="text-xs sm:text-sm font-bold text-white">
                  Upcoming Bollywood, South &amp; Hollywood Releases
                </p>
                <p className="text-[11px] font-semibold text-amber-400 mt-1">
                  Release calendar &rarr;
                </p>
              </Link>

              <Link
                href="/celebs"
                className="block rounded-xl border border-white/10 bg-black/40 p-3.5 hover:border-amber-400 transition-colors"
              >
                <p className="text-xs sm:text-sm font-bold text-white">
                  {birthMonth
                    ? `Celebrities Born in ${birthMonth} & Popular Stars`
                    : 'Browse All 160+ Popular Celebrities'}
                </p>
                <p className="text-[11px] font-semibold text-amber-400 mt-1">
                  Explore directory &rarr;
                </p>
              </Link>
            </div>
          </div>

          {/* Editorial Lists */}
          <div className="rounded-2xl border border-white/[0.08] bg-zinc-900/60 p-5 space-y-3">
            <h3 className="text-base font-bold text-white border-l-4 border-amber-400 pl-3">
              Editorial Lists
            </h3>
            <p className="text-xs text-zinc-400">Curated catalogs on PopcornMoviesHub</p>

            <ul className="space-y-2 text-xs sm:text-sm">
              <li>
                <Link
                  href="/bollywood-movies"
                  className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-zinc-200 hover:border-amber-400 hover:text-amber-400"
                >
                  <span>Top Bollywood Movies</span>
                  <span>&rarr;</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/south-movies"
                  className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-zinc-200 hover:border-amber-400 hover:text-amber-400"
                >
                  <span>Blockbuster South Indian Cinema</span>
                  <span>&rarr;</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/hollywood-movies"
                  className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-zinc-200 hover:border-amber-400 hover:text-amber-400"
                >
                  <span>Popular Hollywood Movies</span>
                  <span>&rarr;</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/browse?sort=rating"
                  className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-zinc-200 hover:border-amber-400 hover:text-amber-400"
                >
                  <span>All-Time Highest Rated Picks</span>
                  <span>&rarr;</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Related & Popular Celebrities Internal Links */}
          {person.relatedStars.length > 0 && (
            <div className="rounded-2xl border border-white/[0.08] bg-zinc-900/60 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white border-l-4 border-amber-400 pl-3">
                  Popular Celebrities
                </h3>
                <Link href="/celebs" className="text-xs font-bold text-amber-400 hover:underline">
                  All &rarr;
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {person.relatedStars.map((star) => {
                  const thumb = resolveTmdbImg(star.profilePath, 'w185');
                  return (
                    <Link
                      key={star.id}
                      href={`/person/${toPersonSlug(star.name, star.id)}`}
                      prefetch={false}
                      className="flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-black/40 p-2 hover:border-amber-400 transition-colors"
                    >
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-zinc-800">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={star.name}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs font-bold text-zinc-500">
                            {star.name?.[0] || '?'}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{star.name}</p>
                        {star.knownFor && (
                          <p className="text-[10px] text-zinc-400 truncate">{star.knownFor}</p>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
