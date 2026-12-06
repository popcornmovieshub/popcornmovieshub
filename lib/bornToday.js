import { getSupabaseServer } from './supabaseServer';

export function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
}

function getIstMonthDayAndLabel() {
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const month = String(istNow.getUTCMonth() + 1).padStart(2, '0');
  const day = String(istNow.getUTCDate()).padStart(2, '0');
  const year = istNow.getUTCFullYear();
  const dateLabel = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(istNow);

  return { mmdd: `${month}-${day}`, currentYear: year, dateLabel };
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

function tmdbFetch(url, key) {
  const isBearer = String(key).length > 45;
  const finalUrl = isBearer
    ? url
    : `${url}${url.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(key)}`;
  const headers = isBearer ? { Authorization: `Bearer ${key}` } : {};
  return fetch(finalUrl, { headers, next: { revalidate: 21600 } });
}

export async function getBornTodayCelebrities() {
  const { mmdd, currentYear, dateLabel } = getIstMonthDayAndLabel();
  const apiKey =
    process.env.TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY ||
    process.env.TMDB_ACCESS_TOKEN ||
    process.env.TMDB_READ_ACCESS_TOKEN ||
    '';

  const matched = [];
  const seenIds = new Set();

  // 1. Check Supabase celebrities table first if birthday matches today (MM-DD)
  try {
    const supabase = getSupabaseServer();
    const { data: celebRows } = await supabase.from('celebrities').select('*').limit(300);
    for (const c of celebRows || []) {
      const bday = String(c.birthday || c.birth_date || '');
      const pid = Number(c.tmdb_id || c.person_id || c.id);
      if (!pid || !c.name || seenIds.has(pid)) continue;
      if (bday.slice(5, 10) === mmdd) {
        const birthYear = Number(bday.slice(0, 4));
        const age = birthYear > 1900 ? currentYear - birthYear : null;
        seenIds.add(pid);
        matched.push({
          id: pid,
          name: c.name,
          profilePath: c.profile_path || c.profile_url || null,
          age,
          isDeceased: Boolean(c.deathday),
          birthLabel: bday || dateLabel,
          topWork: c.known_for || c.known_for_department || 'Cinema',
        });
      }
    }
  } catch {}

  // 2. Gather candidate IDs from Supabase cast/crew + TMDB popular people & verify exact birthdays
  if (apiKey && matched.length < 6) {
    try {
      const supabase = getSupabaseServer();
      const { data: mediaRows } = await supabase
        .from('media_items')
        .select('title, popularity, cast_data, crew_data')
        .limit(80);

      const candidateMap = new Map();

      const sortedMedia = (mediaRows || []).sort(
        (a, b) => Number(b.popularity || 0) - Number(a.popularity || 0)
      );

      for (const row of sortedMedia.slice(0, 30)) {
        for (const p of parseJsonArray(row.cast_data).slice(0, 4)) {
          const pid = Number(p?.id);
          if (pid && p?.name && p?.profile_path && !candidateMap.has(pid)) {
            candidateMap.set(pid, {
              id: pid,
              name: p.name,
              profilePath: p.profile_path,
              topWork: row.title || 'Acting',
            });
          }
        }
      }

      const [p1, p2] = await Promise.all([
        tmdbFetch('https://api.themoviedb.org/3/person/popular?page=1', apiKey).then((r) =>
          r.ok ? r.json() : null
        ),
        tmdbFetch('https://api.themoviedb.org/3/person/popular?page=2', apiKey).then((r) =>
          r.ok ? r.json() : null
        ),
      ]);

      for (const p of [...(p1?.results || []), ...(p2?.results || [])]) {
        const pid = Number(p?.id);
        if (pid && p?.name && p?.profile_path && !candidateMap.has(pid)) {
          candidateMap.set(pid, {
            id: pid,
            name: p.name,
            profilePath: p.profile_path,
            topWork: p.known_for?.[0]?.title || p.known_for?.[0]?.name || 'Acting',
          });
        }
      }

      const candidates = Array.from(candidateMap.values()).slice(0, 45);
      const detailResults = await Promise.all(
        candidates.map((cand) =>
          tmdbFetch(`https://api.themoviedb.org/3/person/${cand.id}`, apiKey)
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        )
      );

      for (let i = 0; i < candidates.length; i++) {
        if (matched.length >= 6) break;
        const details = detailResults[i];
        const cand = candidates[i];
        if (!details?.birthday || seenIds.has(cand.id)) continue;
        if (String(details.birthday).slice(5, 10) === mmdd) {
          const birthYear = Number(String(details.birthday).slice(0, 4));
          const age = birthYear > 1900 ? currentYear - birthYear : null;
          seenIds.add(cand.id);
          matched.push({
            id: cand.id,
            name: details.name || cand.name,
            profilePath: details.profile_path || cand.profilePath,
            age,
            isDeceased: Boolean(details.deathday),
            birthLabel: details.birthday,
            topWork: cand.topWork,
          });
        }
      }

      // 3. Guaranteed Fallback: If fewer than 6 stars match today's exact date, fill with trending spotlight stars so section NEVER vanishes
      if (matched.length < 6) {
        for (const cand of candidates) {
          if (matched.length >= 6) break;
          if (seenIds.has(cand.id)) continue;
          seenIds.add(cand.id);
          matched.push({
            id: cand.id,
            name: cand.name,
            profilePath: cand.profilePath,
            age: null,
            isDeceased: false,
            birthLabel: 'Star Spotlight',
            topWork: cand.topWork,
          });
        }
      }
    } catch {}
  }

  return {
    dateLabel,
    people: matched.slice(0, 6),
    isExactBirthdayMatch: matched.some((p) => p.age !== null),
  };
}
