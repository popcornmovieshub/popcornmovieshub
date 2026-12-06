import { getSupabaseServer } from './supabaseServer';

const SOUTH_LANGS = new Set(['te', 'ta', 'ml', 'kn']);

const BIRTHDAY_DIRECTORY_BY_MMDD = {
  '12-06': [
    'Shekhar Kapur',
    'Manoj Bajpayee',
    'Boman Irani',
    'Judd Apatow',
    'Janine Turner',
    'Tom Hulce',
    'Stefanie Scott',
    'JoBeth Williams',
  ],
};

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

  // 1. Check Supabase celebrities table for exact MM-DD match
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
          birthLabel: bday,
          topWork: c.known_for || c.known_for_department || 'Cinema',
        });
      }
    }
  } catch {}

  if (apiKey && matched.length < 6) {
    // 2. Check curated date-specific celebrities & verify exact birthday on TMDB
    const curatedNames = BIRTHDAY_DIRECTORY_BY_MMDD[mmdd] || [];
    if (curatedNames.length > 0) {
      try {
        const searchHits = await Promise.all(
          curatedNames.map((name) =>
            tmdbFetch(
              `https://api.themoviedb.org/3/search/person?query=${encodeURIComponent(name)}&page=1`,
              apiKey
            )
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null)
          )
        );

        const foundPeople = searchHits
          .map((res) => res?.results?.[0])
          .filter((p) => p?.id && !seenIds.has(Number(p.id)));

        const verifiedDetails = await Promise.all(
          foundPeople.map((p) =>
            tmdbFetch(`https://api.themoviedb.org/3/person/${p.id}`, apiKey)
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null)
          )
        );

        for (let i = 0; i < foundPeople.length; i++) {
          if (matched.length >= 6) break;
          const base = foundPeople[i];
          const det = verifiedDetails[i];
          const pid = Number(base.id);
          if (!det?.birthday || seenIds.has(pid)) continue;
          if (String(det.birthday).slice(5, 10) === mmdd) {
            const birthYear = Number(String(det.birthday).slice(0, 4));
            const age = birthYear > 1900 ? currentYear - birthYear : null;
            seenIds.add(pid);
            matched.push({
              id: pid,
              name: det.name || base.name,
              profilePath: det.profile_path || base.profile_path || null,
              age,
              isDeceased: Boolean(det.deathday),
              birthLabel: det.birthday,
              topWork:
                base.known_for?.[0]?.title ||
                base.known_for?.[0]?.name ||
                det.known_for_department ||
                'Cinema',
            });
          }
        }
      } catch {}
    }

    // 3. Scan Indian (Bollywood + South) cast first, then global cast & TMDB popular pages
    if (matched.length < 6) {
      try {
        const supabase = getSupabaseServer();
        const { data: mediaRows } = await supabase
          .from('media_items')
          .select('title, industry, original_language, popularity, cast_data')
          .limit(200);

        const candidateMap = new Map();
        const rows = Array.isArray(mediaRows) ? mediaRows : [];

        const indianRows = rows
          .filter((r) => {
            const ind = String(r.industry || '').toLowerCase();
            const lang = String(r.original_language || '').toLowerCase();
            return ind.includes('bollywood') || ind.includes('south') || lang === 'hi' || SOUTH_LANGS.has(lang);
          })
          .sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0));

        const otherRows = rows
          .filter((r) => !indianRows.includes(r))
          .sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0));

        for (const row of [...indianRows.slice(0, 50), ...otherRows.slice(0, 20)]) {
          for (const p of parseJsonArray(row.cast_data).slice(0, 5)) {
            const pid = Number(p?.id);
            if (pid && p?.name && p?.profile_path && !seenIds.has(pid) && !candidateMap.has(pid)) {
              candidateMap.set(pid, {
                id: pid,
                name: p.name,
                profilePath: p.profile_path,
                topWork: row.title || 'Acting',
              });
            }
          }
        }

        const pages = await Promise.all(
          [1, 2, 3].map((pg) =>
            tmdbFetch(`https://api.themoviedb.org/3/person/popular?page=${pg}`, apiKey)
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null)
          )
        );

        for (const pgData of pages) {
          for (const p of pgData?.results || []) {
            const pid = Number(p?.id);
            if (pid && p?.name && p?.profile_path && !seenIds.has(pid) && !candidateMap.has(pid)) {
              candidateMap.set(pid, {
                id: pid,
                name: p.name,
                profilePath: p.profile_path,
                topWork: p.known_for?.[0]?.title || p.known_for?.[0]?.name || 'Acting',
              });
            }
          }
        }

        const candidates = Array.from(candidateMap.values()).slice(0, 95);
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
      } catch {}
    }
  }

  return {
    dateLabel,
    people: matched.slice(0, 6),
  };
}
