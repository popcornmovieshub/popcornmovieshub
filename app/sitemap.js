import { getSupabaseServer } from '../lib/supabaseServer';

export const revalidate = 3600;

function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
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

export default async function sitemap() {
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://popcornmovieshub.vercel.app'
  ).replace(/\/$/, '');

  const now = new Date();

  // 1. Core Static & Hub Routes
  const staticRoutes = [
    { path: '', priority: 1.0, changeFrequency: 'daily' },
    { path: '/browse', priority: 0.95, changeFrequency: 'daily' },
    { path: '/bollywood-movies', priority: 0.9, changeFrequency: 'daily' },
    { path: '/bollywood-series', priority: 0.9, changeFrequency: 'daily' },
    { path: '/hollywood-movies', priority: 0.9, changeFrequency: 'daily' },
    { path: '/hollywood-series', priority: 0.9, changeFrequency: 'daily' },
    { path: '/south-movies', priority: 0.9, changeFrequency: 'daily' },
    { path: '/upcoming', priority: 0.9, changeFrequency: 'daily' },
    { path: '/tv-shows', priority: 0.85, changeFrequency: 'daily' },
    { path: '/celebs', priority: 0.85, changeFrequency: 'daily' },
    { path: '/awards', priority: 0.8, changeFrequency: 'weekly' },
  ].map((route) => ({
    url: `${siteUrl}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  // 2. Year Archive Routes (2027 down to 2015)
  const yearRoutes = [];
  for (let yr = 2027; yr >= 2015; yr--) {
    yearRoutes.push({
      url: `${siteUrl}/year/${yr}`,
      lastModified: now,
      changeFrequency: yr >= 2025 ? 'daily' : 'monthly',
      priority: yr >= 2025 ? 0.85 : 0.7,
    });
  }

  // 3. Genre Hub Routes
  const genreSlugs = [
    'action',
    'comedy',
    'horror',
    'thriller',
    'drama',
    'sci-fi',
    'romance',
    'crime',
    'adventure',
    'animation',
    'mystery',
    'family',
    'fantasy',
  ];
  const genreRoutes = genreSlugs.map((g) => ({
    url: `${siteUrl}/genre/${g}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  // 4. Dynamic Title & Celebrity Routes from Supabase
  const titleRoutes = [];
  const celebMap = new Map();

  try {
    const supabase = getSupabaseServer();
    let [batch1, batch2] = await Promise.all([
      supabase
        .from('media_items')
        .select('slug, created_at, cast_data, crew_data')
        .range(0, 999),
      supabase
        .from('media_items')
        .select('slug, created_at, cast_data, crew_data')
        .range(1000, 1999),
    ]);

    if (batch1?.error || batch2?.error) {
      [batch1, batch2] = await Promise.all([
        supabase.from('media_items').select('*').range(0, 999),
        supabase.from('media_items').select('*').range(1000, 1999),
      ]);
    }

    const rows = [...(batch1?.data || []), ...(batch2?.data || [])];

    for (const row of rows) {
      if (!row?.slug) continue;
      const lastMod = row.updated_at || row.created_at || now;
      titleRoutes.push({
        url: `${siteUrl}/title/${row.slug}`,
        lastModified: new Date(lastMod),
        changeFrequency: 'weekly',
        priority: 0.85,
      });

      const castArr = parseJsonArray(row.cast_data || row.cast).slice(0, 6);
      const crewArr = parseJsonArray(row.crew_data || row.crew)
        .filter((c) => c?.job === 'Director')
        .slice(0, 1);

      for (const person of [...castArr, ...crewArr]) {
        const pid = Number(person?.id || person?.person_id);
        const pname = person?.name || person?.full_name;
        if (!pid || !pname || celebMap.has(pid)) continue;
        celebMap.set(pid, `${siteUrl}/person/${toPersonSlug(pname, pid)}`);
      }
    }
  } catch {
    // Fallback gracefully to static + archive routes if DB query fails
  }

  const celebRoutes = Array.from(celebMap.values())
    .slice(0, 1500)
    .map((personUrl) => ({
      url: personUrl,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.75,
    }));

  return [...staticRoutes, ...yearRoutes, ...genreRoutes, ...titleRoutes, ...celebRoutes];
}
