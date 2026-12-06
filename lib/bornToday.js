import { getSupabaseServer } from './supabaseServer';

const CURATED_SPOTLIGHT_STARS = [
  {
    id: 35742,
    name: 'Shah Rukh Khan',
    profilePath: '/tCe12p0f891bA60vH18T40H7j5J.jpg',
    topWork: 'Jawan',
  },
  {
    id: 77234,
    name: 'Deepika Padukone',
    profilePath: '/sL1k23i9j50L0vP7A6m42qW8h9Y.jpg',
    topWork: 'Kalki 2898 AD',
  },
  {
    id: 85034,
    name: 'Ranbir Kapoor',
    profilePath: '/71k6w8n7S3f2m4G9x62zY1v5P8L.jpg',
    topWork: 'Animal',
  },
  {
    id: 237045,
    name: 'Allu Arjun',
    profilePath: '/3k8n9X4s2L1m7P6v5D9qW2z8Y4K.jpg',
    topWork: 'Pushpa 2: The Rule',
  },
  {
    id: 1245,
    name: 'Scarlett Johansson',
    profilePath: '/6NsMbJXRlDZuDzatN2akFdGuTvx.jpg',
    topWork: 'Black Widow',
  },
  {
    id: 500,
    name: 'Tom Cruise',
    profilePath: '/8qBylBsQf4llkGrWR3qAsOtOU8O.jpg',
    topWork: 'Mission: Impossible',
  },
];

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
  const candidateMap = new Map();

  // 1. Pull cast & celebs from Supabase first
  try {
    const supabase = getSupabaseServer();
    const [{ data: celebRows }, { data: mediaRows }] = await Promise.all([
      supabase.from('celebrities').select('*').limit(200),
      supabase.from('media_items').select('title, popularity, cast_data').limit(80),
    ]);

    for (const c of celebRows || []) {
      const bday = String(c.birthday || c.birth_date || '');
      const pid = Number(c.tmdb_id || c.person_id || c.id);
      if (!pid || !c.name) continue;

      if (bday.slice(5, 10) === mmdd && !seenIds.has(pid)) {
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

      if ((c.profile_path || c.profile_url) && !candidateMap.has(pid)) {
        candidateMap.set(pid, {
          id: pid,
          name: c.name,
          profilePath: c.profile_path || c.profile_url,
          topWork: c.known_for || 'Cinema',
        });
      }
    }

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
  } catch {}

  // 2. Check TMDB live birthdays
  if (apiKey && matched.length < 6) {
    try {
      const p1 = await tmdbFetch('https://api.themoviedb.org/3/person/popular?page=1', apiKey).then(
        (r) => (r.ok ? r.json() : null)
      );

      for (const p of p1?.results || []) {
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

      const candidates = Array.from(candidateMap.values()).slice(0, 30);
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

  // 3. Fill remaining slots from Supabase/TMDB candidates or curated fallback so it NEVER returns empty
  for (const cand of candidateMap.values()) {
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

  for (const star of CURATED_SPOTLIGHT_STARS) {
    if (matched.length >= 6) break;
    if (seenIds.has(star.id)) continue;
    seenIds.add(star.id);
    matched.push({
      id: star.id,
      name: star.name,
      profilePath: star.profilePath,
      age: null,
      isDeceased: false,
      birthLabel: 'Star Spotlight',
      topWork: star.topWork,
    });
  }

  return {
    dateLabel,
    people: matched.slice(0, 6),
  };
}
