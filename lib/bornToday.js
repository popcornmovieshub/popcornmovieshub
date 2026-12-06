import { getSupabaseServer } from './supabaseServer';

const SOUTH_LANGS = new Set(['te', 'ta', 'ml', 'kn']);

const CURATED_POPULAR_BY_INDUSTRY = {
  bollywood: [
    { id: 35742, name: 'Shah Rukh Khan', roleLabel: 'Actor', knownFor: 'Jawan' },
    { id: 77234, name: 'Deepika Padukone', roleLabel: 'Actor', knownFor: 'Kalki 2898 AD' },
    { id: 85034, name: 'Ranbir Kapoor', roleLabel: 'Actor', knownFor: 'Animal' },
    { id: 1108120, name: 'Alia Bhatt', roleLabel: 'Actor', knownFor: 'Gangubai Kathiawadi' },
    { id: 42802, name: 'Salman Khan', roleLabel: 'Actor', knownFor: 'Tiger 3' },
    { id: 78749, name: 'Hrithik Roshan', roleLabel: 'Actor', knownFor: 'Fighter' },
  ],
  south: [
    { id: 237045, name: 'Allu Arjun', roleLabel: 'Actor', knownFor: 'Pushpa 2: The Rule' },
    { id: 237046, name: 'Prabhas', roleLabel: 'Actor', knownFor: 'Baahubali 2' },
    { id: 147023, name: 'N.T. Rama Rao Jr.', roleLabel: 'Actor', knownFor: 'Devara' },
    { id: 147024, name: 'Ram Charan', roleLabel: 'Actor', knownFor: 'RRR' },
    { id: 147314, name: 'Samantha Ruth Prabhu', roleLabel: 'Actor', knownFor: 'Citadel: Honey Bunny' },
    { id: 130111, name: 'Rashmika Mandanna', roleLabel: 'Actor', knownFor: 'Pushpa: The Rise' },
  ],
  hollywood: [
    { id: 500, name: 'Tom Cruise', roleLabel: 'Actor', knownFor: 'Mission: Impossible' },
    { id: 1245, name: 'Scarlett Johansson', roleLabel: 'Actor', knownFor: 'Black Widow' },
    { id: 6193, name: 'Leonardo DiCaprio', roleLabel: 'Actor', knownFor: 'Inception' },
    { id: 1136406, name: 'Tom Holland', roleLabel: 'Actor', knownFor: 'Spider-Man: No Way Home' },
    { id: 505710, name: 'Zendaya', roleLabel: 'Actor', knownFor: 'Dune: Part Two' },
    { id: 287, name: 'Brad Pitt', roleLabel: 'Actor', knownFor: 'F1' },
  ],
  others: [
    { id: 15009, name: 'Park Seo-joon', roleLabel: 'Actor', knownFor: 'Itaewon Class' },
    { id: 1252318, name: 'Han So-hee', roleLabel: 'Actor', knownFor: 'My Name' },
    { id: 1347525, name: 'Cha Eun-woo', roleLabel: 'Actor', knownFor: 'True Beauty' },
    { id: 1299271, name: 'Song Kang', roleLabel: 'Actor', knownFor: 'Sweet Home' },
    { id: 21684, name: 'Bong Joon-ho', roleLabel: 'Director', knownFor: 'Parasite' },
    { id: 1810, name: 'Heath Ledger', roleLabel: 'Actor', knownFor: 'The Dark Knight' },
  ],
};

const CURATED_BIRTHDAYS_BY_MMDD = {
  '12-06': {
    bollywood: ['Shekhar Kapur', 'Manoj Bajpayee', 'Boman Irani', 'Raveena Tandon'],
    south: ['Prakash Raj', 'Nani', 'Anushka Shetty', 'Vijay Sethupathi'],
    hollywood: ['Judd Apatow', 'Janine Turner', 'Tom Hulce', 'Stefanie Scott', 'JoBeth Williams'],
    others: ['Park Seo-joon', 'Gong Yoo', 'Lee Min-ho', 'Ken Watanabe'],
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
  return fetch(finalUrl, { headers, next: { revalidate: 21600 } });
}

function classifyPersonIndustry(personDetails, fallbackIndustry = 'hollywood') {
  const pob = String(personDetails?.place_of_birth || '').toLowerCase();
  const southHints = [
    'hyderabad',
    'chennai',
    'bengaluru',
    'bangalore',
    'kochi',
    'kerala',
    'tamil nadu',
    'telangana',
    'andhra',
    'karnataka',
    'mangalore',
    'mysore',
    'thiruvananthapuram',
    'coimbatore',
    'madurai',
  ];
  if (southHints.some((h) => pob.includes(h))) return 'south';
  if (pob.includes('india') || pob.includes('mumbai') || pob.includes('delhi') || pob.includes('kolkata') || pob.includes('pune') || pob.includes('jaipur') || pob.includes('lucknow')) {
    return 'bollywood';
  }
  if (
    pob.includes('usa') ||
    pob.includes('united states') ||
    pob.includes('california') ||
    pob.includes('new york') ||
    pob.includes('uk') ||
    pob.includes('england') ||
    pob.includes('london') ||
    pob.includes('canada') ||
    pob.includes('australia')
  ) {
    return 'hollywood';
  }
  if (pob) return 'others';
  return fallbackIndustry;
}

async function hydrateCuratedList(entries, apiKey) {
  if (!apiKey) return [];
  const results = await Promise.all(
    entries.map((entry) =>
      tmdbFetch(`https://api.themoviedb.org/3/person/${entry.id}`, apiKey)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
    )
  );
  return entries.map((entry, idx) => {
    const det = results[idx];
    return {
      id: entry.id,
      name: det?.name || entry.name,
      profilePath: det?.profile_path || null,
      roleLabel: entry.roleLabel || det?.known_for_department || 'Actor',
      knownFor: entry.knownFor || '',
    };
  });
}

export async function getPopularCelebritiesByIndustry() {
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

  // 1. Extract from Supabase media_items
  try {
    const supabase = getSupabaseServer();
    const { data: rows } = await supabase.from('media_items').select('*').limit(350);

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

  // 2. Top up any industry bucket with live TMDB photos for verified top stars
  for (const key of ['bollywood', 'south', 'hollywood', 'others']) {
    if (output[key].length < 6) {
      const hydrated = await hydrateCuratedList(CURATED_POPULAR_BY_INDUSTRY[key], apiKey);
      for (const star of hydrated) {
        if (output[key].length >= 6) break;
        if (star.profilePath && !output[key].some((s) => s.id === star.id)) {
          output[key].push(star);
        }
      }
    }
  }

  // 3. Balanced "All" mix across Bollywood, South, Hollywood & Others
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
}

export async function getBornTodayCelebritiesByIndustry() {
  const { mmdd, currentYear, dateLabel } = getIstMonthDayAndLabel();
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

  function addToBucket(bucketKey, item) {
    if (!item?.id || seenIds.has(item.id)) return;
    seenIds.add(item.id);
    if (buckets[bucketKey].length < 6) {
      buckets[bucketKey].push(item);
    }
  }

  if (apiKey) {
    // 1. Search curated date-specific celebrities per industry & verify exact birthday on TMDB
    const curatedMap = CURATED_BIRTHDAYS_BY_MMDD[mmdd] || {};
    for (const key of ['bollywood', 'south', 'hollywood', 'others']) {
      const names = curatedMap[key] || [];
      if (names.length === 0) continue;
      try {
        const hits = await Promise.all(
          names.map((n) =>
            tmdbFetch(`https://api.themoviedb.org/3/search/person?query=${encodeURIComponent(n)}&page=1`, apiKey)
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null)
          )
        );
        const found = hits.map((h) => h?.results?.[0]).filter((p) => p?.id && !seenIds.has(Number(p.id)));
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
            addToBucket(key, {
              id: Number(base.id),
              name: det.name || base.name,
              profilePath: det.profile_path || base.profile_path || null,
              age,
              isDeceased: Boolean(det.deathday),
              birthLabel: det.birthday,
              topWork: base.known_for?.[0]?.title || base.known_for?.[0]?.name || det.known_for_department || 'Cinema',
            });
          }
        }
      } catch {}
    }

    // 2. Scan TMDB Popular pages 1-4 & classify into Bollywood / South / Hollywood / Others
    try {
      const pages = await Promise.all(
        [1, 2, 3, 4].map((pg) =>
          tmdbFetch(`https://api.themoviedb.org/3/person/popular?page=${pg}`, apiKey)
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        )
      );
      const candidates = [];
      for (const pg of pages) {
        for (const p of pg?.results || []) {
          const pid = Number(p?.id);
          if (pid && p?.name && p?.profile_path && !seenIds.has(pid)) {
            candidates.push(p);
          }
        }
      }
      const detList = await Promise.all(
        candidates.slice(0, 75).map((c) =>
          tmdbFetch(`https://api.themoviedb.org/3/person/${c.id}`, apiKey)
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        )
      );
      for (let i = 0; i < detList.length; i++) {
        const det = detList[i];
        const base = candidates[i];
        if (!det?.birthday) continue;
        if (String(det.birthday).slice(5, 10) === mmdd) {
          const birthYear = Number(String(det.birthday).slice(0, 4));
          const age = birthYear > 1900 ? currentYear - birthYear : null;
          const bKey = classifyPersonIndustry(det, 'hollywood');
          addToBucket(bKey, {
            id: Number(base.id),
            name: det.name || base.name,
            profilePath: det.profile_path || base.profile_path,
            age,
            isDeceased: Boolean(det.deathday),
            birthLabel: det.birthday,
            topWork: base.known_for?.[0]?.title || base.known_for?.[0]?.name || 'Cinema',
          });
        }
      }
    } catch {}
  }

  // 3. Top up each industry tab with curated stars for that industry so NO tab is ever empty
  for (const key of ['bollywood', 'south', 'hollywood', 'others']) {
    if (buckets[key].length < 6) {
      const hydrated = await hydrateCuratedList(CURATED_POPULAR_BY_INDUSTRY[key], apiKey);
      for (const star of hydrated) {
        if (buckets[key].length >= 6) break;
        if (!star.profilePath) continue;
        addToBucket(key, {
          id: star.id,
          name: star.name,
          profilePath: star.profilePath,
          age: null,
          isDeceased: false,
          birthLabel: 'Star Spotlight',
          topWork: star.knownFor,
        });
      }
    }
  }

  // 4. Build balanced "All" tab (prioritizing exact birthday matches first)
  const allMix = [];
  const seenAll = new Set();
  for (let i = 0; i < 6; i++) {
    for (const key of ['bollywood', 'south', 'hollywood', 'others']) {
      const item = buckets[key][i];
      if (item && !seenAll.has(item.id) && allMix.length < 6) {
        seenAll.add(item.id);
        allMix.push(item);
      }
    }
  }

  return {
    dateLabel,
    byIndustry: {
      all: allMix,
      ...buckets,
    },
  };
}
