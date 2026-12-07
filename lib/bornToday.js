import { unstable_cache } from 'next/cache';
import { getSupabaseServer } from './supabaseServer';

const SOUTH_LANGS = new Set(['te', 'ta', 'ml', 'kn']);

const POPULAR_STAR_NAMES = {
  bollywood: [
    'Shah Rukh Khan',
    'Deepika Padukone',
    'Ranbir Kapoor',
    'Alia Bhatt',
    'Salman Khan',
    'Hrithik Roshan',
  ],
  south: [
    'Allu Arjun',
    'Prabhas',
    'N. T. Rama Rao Jr.',
    'Ram Charan',
    'Rashmika Mandanna',
    'Vijay Deverakonda',
  ],
  hollywood: [
    'Tom Cruise',
    'Scarlett Johansson',
    'Leonardo DiCaprio',
    'Tom Holland',
    'Zendaya',
    'Brad Pitt',
  ],
  others: [
    'Park Seo-joon',
    'Han So-hee',
    'Bong Joon-ho',
    'Lee Jung-jae',
    'Gong Yoo',
    'Song Kang',
  ],
};

const BIRTHDAY_NAMES_BY_MMDD = {
  '12-06': {
    bollywood: ['Shekhar Kapur', 'Deepak Tijori', 'Bina Rai', 'Pritish Nandy'],
    south: ['Prabhudeva', 'S. P. Charan', 'Ravichandran', 'Ashwini Bhave'],
    hollywood: ['Judd Apatow', 'Janine Turner', 'Tom Hulce', 'Stefanie Scott', 'JoBeth Williams', 'Nick Park'],
    others: ['Hwang Jung-min', 'Masami Nagasawa', 'Joe Hisaishi', 'Kentaro Sakaguchi'],
  },
};

export function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
}

export function getIstMonthDayAndLabel() {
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
  return fetch(finalUrl, {
    headers,
    signal: AbortSignal.timeout(4500),
    next: { revalidate: 21600 },
  });
}

async function resolveStarsByNames(names, apiKey) {
  if (!apiKey || !Array.isArray(names) || names.length === 0) return [];
  const responses = await Promise.all(
    names.map((name) =>
      tmdbFetch(
        `https://api.themoviedb.org/3/search/person?query=${encodeURIComponent(name)}&page=1`,
        apiKey
      )
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
    )
  );

  const resolved = [];
  const seen = new Set();
  for (const res of responses) {
    const match = (res?.results || []).find((p) => p?.id && p?.name && p?.profile_path);
    if (!match || seen.has(Number(match.id))) continue;
    seen.add(Number(match.id));
    const knownFor = (match.known_for || [])
      .map((k) => k.title || k.name)
      .filter(Boolean)
      .slice(0, 1)
      .join('');

    resolved.push({
      id: Number(match.id),
      name: match.name,
      profilePath: match.profile_path,
      roleLabel: match.known_for_department || 'Acting',
      knownFor: knownFor || match.known_for_department || 'Cinema',
    });
  }
  return resolved;
}

function classifyPersonIndustry(personDetails, fallback = 'hollywood') {
  const pob = String(personDetails?.place_of_birth || '').toLowerCase();
  const southHints = [
    'hyderabad', 'chennai', 'bengaluru', 'bangalore', 'kochi', 'kerala',
    'tamil nadu', 'telangana', 'andhra', 'karnataka', 'mangalore',
    'mysore', 'thiruvananthapuram', 'coimbatore', 'madurai',
  ];
  if (southHints.some((h) => pob.includes(h))) return 'south';
  if (
    pob.includes('india') || pob.includes('mumbai') || pob.includes('delhi') ||
    pob.includes('kolkata') || pob.includes('pune') || pob.includes('jaipur') ||
    pob.includes('lucknow') || pob.includes('chandigarh') || pob.includes('lahore')
  ) {
    return 'bollywood';
  }
  if (
    pob.includes('usa') || pob.includes('united states') || pob.includes('california') ||
    pob.includes('new york') || pob.includes('uk') || pob.includes('england') ||
    pob.includes('london') || pob.includes('canada') || pob.includes('australia')
  ) {
    return 'hollywood';
  }
  if (pob) return 'others';
  return fallback;
}

const getCachedPopularCelebrities = unstable_cache(
  async () => {
    const apiKey =
      process.env.TMDB_API_KEY ||
      process.env.NEXT_PUBLIC_TMDB_API_KEY ||
      process.env.TMDB_ACCESS_TOKEN ||
      process.env.TMDB_READ_ACCESS_TOKEN ||
      '';

    const buckets = {
      bollywood: new Map(),
      south: new Map(),
      hollywood: new Map(),
      others: new Map(),
    };

    try {
      const supabase = getSupabaseServer();
      let { data: rows, error } = await supabase
        .from('media_items')
        .select('title, name, industry, original_language, popularity, vote_count, cast_data, crew_data')
        .order('popularity', { ascending: false })
        .limit(220);

      if (error) {
        const fallbackRes = await supabase
          .from('media_items')
          .select('*')
          .order('popularity', { ascending: false })
          .limit(220);
        rows = fallbackRes.data;
      }

      for (const row of rows || []) {
        const ind = String(row?.industry || '').toLowerCase();
        const lang = String(row?.original_language || row?.language || '').toLowerCase();
        let bucketKey = 'others';
        if (ind.includes('bollywood') || lang === 'hi') bucketKey = 'bollywood';
        else if (ind.includes('south') || SOUTH_LANGS.has(lang)) bucketKey = 'south';
        else if (ind.includes('hollywood') || lang === 'en') bucketKey = 'hollywood';

        const target = buckets[bucketKey];
        const w = Number(row.popularity || row.vote_count || 1);
        const people = [
          ...parseJsonArray(row.cast_data || row.cast).slice(0, 5).map((p) => ({ ...p, role: 'Actor' })),
          ...parseJsonArray(row.crew_data || row.crew)
            .filter((c) => c?.job === 'Director')
            .slice(0, 1)
            .map((p) => ({ ...p, role: 'Director' })),
        ];

        for (const p of people) {
          const pid = Number(p?.id || p?.person_id);
          const pname = p?.name || p?.full_name;
          const img = p?.profile_path || p?.profile_url;
          if (!pid || !pname || !img) continue;
          const ex = target.get(pid);
          if (ex) ex.score += w;
          else {
            target.set(pid, {
              id: pid,
              name: pname,
              profilePath: img,
              roleLabel: p.role,
              knownFor: row.title || row.name || '',
              score: w,
            });
          }
        }
      }
    } catch {}

    const output = {
      bollywood: Array.from(buckets.bollywood.values()).sort((a, b) => b.score - a.score).slice(0, 6),
      south: Array.from(buckets.south.values()).sort((a, b) => b.score - a.score).slice(0, 6),
      hollywood: Array.from(buckets.hollywood.values()).sort((a, b) => b.score - a.score).slice(0, 6),
      others: Array.from(buckets.others.values()).sort((a, b) => b.score - a.score).slice(0, 6),
    };

    for (const key of ['bollywood', 'south', 'hollywood', 'others']) {
      if (output[key].length < 6) {
        const resolved = await resolveStarsByNames(POPULAR_STAR_NAMES[key], apiKey);
        for (const star of resolved) {
          if (output[key].length >= 6) break;
          if (!output[key].some((s) => s.id === star.id)) {
            output[key].push(star);
          }
        }
      }
    }

    const allMix = [];
    const seenAll = new Set();
    for (let i = 0; i < 6; i++) {
      for (const key of ['bollywood', 'south', 'hollywood', 'others']) {
        const star = output[key][i];
        if (star && !seenAll.has(star.id) && allMix.length < 6) {
          seenAll.add(star.id);
          allMix.push(star);
        }
      }
    }

    return {
      all: allMix,
      ...output,
    };
  },
  ['popular-celebrities-by-industry-v2'],
  { revalidate: 21600 }
);

export async function getPopularCelebritiesByIndustry() {
  return getCachedPopularCelebrities();
}

const getCachedBornToday = unstable_cache(
  async (mmdd, currentYear, dateLabel) => {
    const apiKey =
      process.env.TMDB_API_KEY ||
      process.env.NEXT_PUBLIC_TMDB_API_KEY ||
      process.env.TMDB_ACCESS_TOKEN ||
      process.env.TMDB_READ_ACCESS_TOKEN ||
      '';

    const buckets = {
      bollywood: [],
      south: [],
      hollywood: [],
      others: [],
    };
    const seenIds = new Set();

    function addMatch(bucketKey, item) {
      if (!item?.id || seenIds.has(item.id)) return;
      seenIds.add(item.id);
      if (buckets[bucketKey].length < 6) {
        buckets[bucketKey].push(item);
      }
    }

    if (apiKey) {
      const curatedForDate = BIRTHDAY_NAMES_BY_MMDD[mmdd] || {};
      for (const key of ['bollywood', 'south', 'hollywood', 'others']) {
        const names = curatedForDate[key] || [];
        if (names.length === 0) continue;
        try {
          const searchHits = await Promise.all(
            names.map((n) =>
              tmdbFetch(`https://api.themoviedb.org/3/search/person?query=${encodeURIComponent(n)}&page=1`, apiKey)
                .then((r) => (r.ok ? r.json() : null))
                .catch(() => null)
            )
          );
          const found = searchHits
            .map((h) => (h?.results || []).find((p) => p?.id && p?.profile_path))
            .filter((p) => p && !seenIds.has(Number(p.id)));

          const details = await Promise.all(
            found.map((p) =>
              tmdbFetch(`https://api.themoviedb.org/3/person/${p.id}`, apiKey)
                .then((r) => (r.ok ? r.json() : null))
                .catch(() => null)
            )
          );

          for (let i = 0; i < found.length; i++) {
            const base = found[i];
            const det = details[i];
            if (!det?.birthday) continue;
            if (String(det.birthday).slice(5, 10) === mmdd) {
              const birthYear = Number(String(det.birthday).slice(0, 4));
              const age = birthYear > 1900 ? currentYear - birthYear : null;
              const knownFor = (base.known_for || [])
                .map((k) => k.title || k.name)
                .filter(Boolean)
                .slice(0, 1)
                .join('');
              addMatch(key, {
                id: Number(base.id),
                name: det.name || base.name,
                profilePath: det.profile_path || base.profile_path,
                age,
                isDeceased: Boolean(det.deathday),
                birthLabel: det.birthday,
                topWork: knownFor || det.known_for_department || 'Cinema',
              });
            }
          }
        } catch {}
      }

      try {
        const supabase = getSupabaseServer();
        const [mediaRes, ...pages] = await Promise.all([
          supabase
            .from('media_items')
            .select('title, industry, original_language, popularity, cast_data')
            .order('popularity', { ascending: false })
            .limit(80),
          ...[1, 2].map((pg) =>
            tmdbFetch(`https://api.themoviedb.org/3/person/popular?page=${pg}`, apiKey)
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null)
          ),
        ]);

        const mediaRows = mediaRes?.data || [];
        const candidateMap = new Map();

        for (const row of mediaRows) {
          const ind = String(row?.industry || '').toLowerCase();
          const lang = String(row?.original_language || '').toLowerCase();
          const fallbackInd =
            ind.includes('bollywood') || lang === 'hi'
              ? 'bollywood'
              : ind.includes('south') || SOUTH_LANGS.has(lang)
              ? 'south'
              : ind.includes('hollywood') || lang === 'en'
              ? 'hollywood'
              : 'others';

          for (const p of parseJsonArray(row.cast_data).slice(0, 4)) {
            const pid = Number(p?.id);
            if (pid && p?.name && p?.profile_path && !seenIds.has(pid) && !candidateMap.has(pid)) {
              candidateMap.set(pid, {
                id: pid,
                name: p.name,
                profilePath: p.profile_path,
                topWork: row.title || 'Acting',
                fallbackInd,
              });
            }
          }
        }

        for (const pg of pages) {
          for (const p of pg?.results || []) {
            const pid = Number(p?.id);
            if (pid && p?.name && p?.profile_path && !seenIds.has(pid) && !candidateMap.has(pid)) {
              const knownFor = (p.known_for || [])
                .map((k) => k.title || k.name)
                .filter(Boolean)
                .slice(0, 1)
                .join('');
              candidateMap.set(pid, {
                id: pid,
                name: p.name,
                profilePath: p.profile_path,
                topWork: knownFor || 'Acting',
                fallbackInd: 'hollywood',
              });
            }
          }
        }

        const candidates = Array.from(candidateMap.values()).slice(0, 36);
        const detList = await Promise.all(
          candidates.map((c) =>
            tmdbFetch(`https://api.themoviedb.org/3/person/${c.id}`, apiKey)
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null)
          )
        );

        for (let i = 0; i < candidates.length; i++) {
          const det = detList[i];
          const cand = candidates[i];
          if (!det?.birthday) continue;
          if (String(det.birthday).slice(5, 10) === mmdd) {
            const birthYear = Number(String(det.birthday).slice(0, 4));
            const age = birthYear > 1900 ? currentYear - birthYear : null;
            const bKey = classifyPersonIndustry(det, cand.fallbackInd);
            addMatch(bKey, {
              id: cand.id,
              name: det.name || cand.name,
              profilePath: det.profile_path || cand.profilePath,
              age,
              isDeceased: Boolean(det.deathday),
              birthLabel: det.birthday,
              topWork: cand.topWork,
            });
          }
        }
      } catch {}
    }

    const allMatches = [];
    const seenAll = new Set();
    for (let i = 0; i < 6; i++) {
      for (const key of ['bollywood', 'south', 'hollywood', 'others']) {
        const item = buckets[key][i];
        if (item && !seenAll.has(item.id) && allMatches.length < 6) {
          seenAll.add(item.id);
          allMatches.push(item);
        }
      }
    }

    return {
      dateLabel,
      byIndustry: {
        all: allMatches,
        ...buckets,
      },
    };
  },
  ['born-today-celebrities-v2'],
  { revalidate: 21600 }
);

export async function getBornTodayCelebritiesByIndustry() {
  const { mmdd, currentYear, dateLabel } = getIstMonthDayAndLabel();
  return getCachedBornToday(mmdd, currentYear, dateLabel);
}
