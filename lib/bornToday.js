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

function getIstDateInfo(offsetDays = 0) {
  const target = new Date(Date.now() + offsetDays * 86400000);
  const iso = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(target); // YYYY-MM-DD

  const displayDate = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'long',
    day: 'numeric',
  }).format(target);

  return {
    iso,
    mmdd: iso.slice(5), // MM-DD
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

export async function getBornTodayCelebrities() {
  const apiKey = getTmdbKey();
  const today = getIstDateInfo(0);
  const tomorrow = getIstDateInfo(1);
  const dayAfter = getIstDateInfo(2);

  if (!apiKey) {
    return { dateLabel: today.displayDate, people: [] };
  }

  try {
    const candidateIds = new Set();

    // 1. Pull top cast & directors from local Supabase catalog (includes Indian stars)
    const supabase = getSupabaseServer();
    const { data: rows } = await supabase
      .from('media_items')
      .select('cast_data, crew_data')
      .order('popularity', { ascending: false, nullsFirst: false })
      .limit(35);

    for (const row of rows || []) {
      const people = [
        ...(Array.isArray(row.cast_data) ? row.cast_data.slice(0, 4) : []),
        ...(Array.isArray(row.crew_data) ? row.crew_data.slice(0, 1) : []),
      ];
      for (const p of people) {
        if (p?.id) candidateIds.add(Number(p.id));
      }
    }

    // 2. Pull trending global stars from TMDB Popular People
    const [p1, p2] = await Promise.all([
      tmdbFetch('https://api.themoviedb.org/3/person/popular?page=1', apiKey).then((r) =>
        r.ok ? r.json() : null
      ),
      tmdbFetch('https://api.themoviedb.org/3/person/popular?page=2', apiKey).then((r) =>
        r.ok ? r.json() : null
      ),
    ]);

    for (const person of [...(p1?.results || []), ...(p2?.results || [])]) {
      if (person?.id) candidateIds.add(Number(person.id));
    }

    const ids = Array.from(candidateIds).slice(0, 50);

    // Fetch in two safe batches to stay well within TMDB rate limits
    const batch1 = await Promise.all(
      ids.slice(0, 25).map((id) =>
        tmdbFetch(`https://api.themoviedb.org/3/person/${id}?append_to_response=combined_credits`, apiKey)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      )
    );
    const batch2 = await Promise.all(
      ids.slice(25, 50).map((id) =>
        tmdbFetch(`https://api.themoviedb.org/3/person/${id}?append_to_response=combined_credits`, apiKey)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      )
    );

    const allProfiles = [...batch1, ...batch2].filter((p) => p && p.id && p.birthday);

    const exactMatches = [];
    const upcomingMatches = [];

    for (const person of allProfiles) {
      const bMmdd = String(person.birthday).slice(5);
      const isToday = bMmdd === today.mmdd;
      const isUpcoming = bMmdd === tomorrow.mmdd || bMmdd === dayAfter.mmdd;

      if (!isToday && !isUpcoming) continue;

      const credits = [
        ...(person.combined_credits?.cast || []),
        ...(person.combined_credits?.crew || []),
      ].sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0));

      const topWork = credits[0]?.title || credits[0]?.name || person.known_for_department || '';
      const age = calculateAge(person.birthday, person.deathday);

      const entry = {
        id: Number(person.id),
        name: person.name,
        profilePath: person.profile_path || null,
        birthday: person.birthday,
        birthLabel: formatBirthLabel(person.birthday),
        age,
        isDeceased: Boolean(person.deathday),
        isToday,
        topWork,
        popularity: Number(person.popularity || 0),
      };

      if (isToday) {
        exactMatches.push(entry);
      } else {
        upcomingMatches.push(entry);
      }
    }

    exactMatches.sort((a, b) => b.popularity - a.popularity);
    upcomingMatches.sort((a, b) => b.popularity - a.popularity);

    const combined =
      exactMatches.length >= 6
        ? exactMatches.slice(0, 6)
        : [...exactMatches, ...upcomingMatches].slice(0, 6);

    return {
      dateLabel: today.displayDate,
      people: combined,
    };
  } catch {
    return { dateLabel: today.displayDate, people: [] };
  }
}
