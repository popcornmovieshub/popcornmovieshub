import { getSupabaseServer } from './supabaseServer';

function getTmdbKey() {
  return (
    process.env.TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY ||
    process.env.TMDB_ACCESS_TOKEN ||
    process.env.TMDB_READ_ACCESS_TOKEN ||
    ''
  );
}

function tmdbFetch(url, key) {
  const isBearer = String(key).length > 45;
  const finalUrl = isBearer
    ? url
    : `${url}${url.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(key)}`;
  const headers = isBearer ? { Authorization: `Bearer ${key}` } : {};
  return fetch(finalUrl, { headers, next: { revalidate: 86400 } });
}

export function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
}

function getIstDateInfo() {
  const now = new Date();
  const iso = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now); // YYYY-MM-DD

  const displayDate = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'long',
    day: 'numeric',
  }).format(now);

  return {
    iso,
    mmdd: iso.slice(5), // MM-DD (e.g. "12-05")
    displayDate,
  };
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

function formatBirthLabel(birthday) {
  if (!birthday) return '';
  const d = new Date(birthday);
  if (Number.isNaN(d.getTime())) return birthday;
  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

function pickBestKnownWork(person) {
  const rawCredits = [
    ...(person.combined_credits?.cast || []),
    ...(person.combined_credits?.crew || []),
  ];

  const scripted = rawCredits.filter((c) => {
    const gIds = Array.isArray(c.genre_ids) ? c.genre_ids : [];
    if (gIds.includes(10767) || gIds.includes(10763)) return false;
    const t = String(c.title || c.name || '').toLowerCase();
    if (
      t.includes('tonight show') ||
      t.includes('daily show') ||
      t.includes('late show') ||
      t.includes('late night') ||
      t.includes('jimmy kimmel') ||
      t.includes('graham norton') ||
      t.includes('ellen degeneres') ||
      t.includes('saturday night live') ||
      t.includes('oscars') ||
      t.includes('academy awards') ||
      t.includes('golden globe')
    ) {
      return false;
    }
    return Boolean(c.title || c.name);
  });

  const pool = scripted.length > 0 ? scripted : rawCredits;
  pool.sort(
    (a, b) =>
      Number(b.vote_count || 0) * 0.4 +
      Number(b.popularity || 0) -
      (Number(a.vote_count || 0) * 0.4 + Number(a.popularity || 0))
  );

  return pool[0]?.title || pool[0]?.name || person.known_for_department || '';
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function getBornTodayCelebrities() {
  const apiKey = getTmdbKey();
  const today = getIstDateInfo();

  if (!apiKey) {
    return { dateLabel: today.displayDate, people: [] };
  }

  try {
    const candidateIds = new Set();

    // 1. Collect cast & directors from local Supabase catalog (Bollywood, South, Hollywood)
    const supabase = getSupabaseServer();
    const { data: rows } = await supabase
      .from('media_items')
      .select('cast_data, crew_data')
      .order('popularity', { ascending: false, nullsFirst: false })
      .limit(500);

    for (const row of rows || []) {
      const people = [
        ...(Array.isArray(row.cast_data) ? row.cast_data.slice(0, 10) : []),
        ...(Array.isArray(row.crew_data) ? row.crew_data.slice(0, 2) : []),
      ];
      for (const p of people) {
        if (p?.id) candidateIds.add(Number(p.id));
      }
    }

    // 2. Collect top 20 pages of TMDB Popular People + Daily/Weekly Trending
    const pageNumbers = Array.from({ length: 20 }, (_, i) => i + 1);
    const popularResponses = await Promise.all([
      ...pageNumbers.map((page) =>
        tmdbFetch(`https://api.themoviedb.org/3/person/popular?page=${page}`, apiKey)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      ),
      tmdbFetch('https://api.themoviedb.org/3/trending/person/day', apiKey)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      tmdbFetch('https://api.themoviedb.org/3/trending/person/week', apiKey)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]);

    for (const pageData of popularResponses) {
      for (const person of pageData?.results || []) {
        if (person?.id) candidateIds.add(Number(person.id));
      }
    }

    const ids = Array.from(candidateIds).slice(0, 450);

    // Fetch details in paced batches of 45
    const allProfiles = [];
    for (let i = 0; i < ids.length; i += 45) {
      const chunk = ids.slice(i, i + 45);
      const batchRes = await Promise.all(
        chunk.map((id) =>
          tmdbFetch(`https://api.themoviedb.org/3/person/${id}?append_to_response=combined_credits`, apiKey)
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        )
      );
      allProfiles.push(...batchRes);
      if (i + 45 < ids.length) await sleep(160);
    }

    // STRICTLY match ONLY celebrities born on today's exact month & day (MM-DD)
    const exactTodayMatches = [];

    for (const person of allProfiles) {
      if (!person || !person.id || !person.birthday) continue;
      const bMmdd = String(person.birthday).slice(5);
      if (bMmdd !== today.mmdd) continue;

      exactTodayMatches.push({
        id: Number(person.id),
        name: person.name,
        profilePath: person.profile_path || null,
        birthday: person.birthday,
        birthLabel: formatBirthLabel(person.birthday),
        age: calculateAge(person.birthday, person.deathday),
        isDeceased: Boolean(person.deathday),
        topWork: pickBestKnownWork(person),
        popularity: Number(person.popularity || 0),
      });
    }

    // Prioritize celebrities with profile photos, then sort by popularity
    exactTodayMatches.sort((a, b) => {
      const aHasImg = a.profilePath ? 1 : 0;
      const bHasImg = b.profilePath ? 1 : 0;
      if (aHasImg !== bHasImg) return bHasImg - aHasImg;
      return b.popularity - a.popularity;
    });

    return {
      dateLabel: today.displayDate,
      people: exactTodayMatches.slice(0, 6),
    };
  } catch {
    return { dateLabel: today.displayDate, people: [] };
  }
}
