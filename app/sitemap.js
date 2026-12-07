import { getSupabaseServer } from '../lib/supabaseServer';

export const revalidate = 3600;

const CORE_CELEB_FALLBACKS = [
  { id: 35742, name: 'Shah Rukh Khan' },
  { id: 53975, name: 'Deepika Padukone' },
  { id: 85034, name: 'Ranbir Kapoor' },
  { id: 1108120, name: 'Alia Bhatt' },
  { id: 42802, name: 'Salman Khan' },
  { id: 78749, name: 'Hrithik Roshan' },
  { id: 108215, name: 'Allu Arjun' },
  { id: 237045, name: 'Prabhas' },
  { id: 148037, name: 'N. T. Rama Rao Jr.' },
  { id: 147023, name: 'Ram Charan' },
  { id: 1752056, name: 'Rashmika Mandanna' },
  { id: 1620776, name: 'Vijay Deverakonda' },
  { id: 500, name: 'Tom Cruise' },
  { id: 1245, name: 'Scarlett Johansson' },
  { id: 6193, name: 'Leonardo DiCaprio' },
  { id: 1136406, name: 'Tom Holland' },
  { id: 505710, name: 'Zendaya' },
  { id: 287, name: 'Brad Pitt' },
  { id: 1299212, name: 'Park Seo-joon' },
  { id: 2158555, name: 'Han So-hee' },
  { id: 21684, name: 'Bong Joon-ho' },
  { id: 73249, name: 'Lee Jung-jae' },
];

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

  for (const star of CORE_CELEB_FALLBACKS) {
    celebMap.set(star.id, `${siteUrl}/person/${toPersonSlug(star.name, star.id)}`);
  }

  try {
    const supabase = getSupabaseServer();
    const [batch1, batch2] = await Promise.all([
      supabase
        .from('media_items')
        .select('slug, updated_at, created_at, cast_data, cast_members, crew_data')
        .range(0, 999),
      supabase
        .from('media_items')
        .select('slug, updated_at, created_at, cast_data, cast_members, crew_data')
        .range(1000, 1999),
    ]);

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

      const primaryCast = parseJsonArray(row.cast_data);
      const secondaryCast = parseJsonArray(row.cast_members);
      const castArr = (primaryCast.length > 0 ? primaryCast : secondaryCast).slice(0, 10);
      const crewArr = parseJsonArray(row.crew_data)
        .filter((c) => c?.job === 'Director')
        .slice(0, 2);

      for (const person of [...castArr, ...crewArr]) {
        const pid = Number(person?.id || person?.person_id || person?.tmdb_id);
        const pname = person?.name || person?.full_name || person?.original_name;
        if (!pid || !pname || celebMap.has(pid)) continue;
        celebMap.set(pid, `${siteUrl}/person/${toPersonSlug(pname, pid)}`);
      }
    }
  } catch {
    // Keep static + core celeb routes if DB fails
  }

  const celebRoutes = Array.from(celebMap.values())
    .slice(0, 3000)
    .map((personUrl) => ({
      url: personUrl,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.75,
    }));

  return [...staticRoutes, ...yearRoutes, ...genreRoutes, ...titleRoutes, ...celebRoutes];
}
