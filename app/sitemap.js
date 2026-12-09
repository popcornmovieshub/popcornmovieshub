import { getSupabaseServer } from '../lib/supabaseServer';

export const revalidate = 86400;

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

async function fetchAllMediaRowsStable() {
  const supabase = getSupabaseServer();
  const allRows = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('media_items')
      .select('id, slug, updated_at, created_at, cast_data, cast_members, crew_data')
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error || !data || data.length === 0) break;
    allRows.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
    if (allRows.length >= 45000) break;
  }

  return allRows;
}

// Next.js generates /sitemap.xml index pointing to:
// /sitemap/0.xml (Static, Hubs, Years, Genres)
// /sitemap/1.xml (All Movies, Web Series & TV Shows)
// /sitemap/2.xml (All Celebrities: Actors & Directors)
export async function generateSitemaps() {
  return [{ id: 0 }, { id: 1 }, { id: 2 }];
}

export default async function sitemap({ id }) {
  const sitemapId = Number(id);
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://popcornmovieshub.vercel.app'
  ).replace(/\/$/, '');

  const now = new Date();

  // SITEMAP 0: Static Hubs, Year Archives & Genre Pages
  if (sitemapId === 0) {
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

    const yearRoutes = [];
    for (let yr = 2027; yr >= 2015; yr--) {
      yearRoutes.push({
        url: `${siteUrl}/year/${yr}`,
        lastModified: now,
        changeFrequency: yr >= 2025 ? 'daily' : 'monthly',
        priority: yr >= 2025 ? 0.85 : 0.7,
      });
    }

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

    return [...staticRoutes, ...yearRoutes, ...genreRoutes];
  }

  // SITEMAP 1: All Movies, Web Series & TV Shows (/title/...)
  if (sitemapId === 1) {
    const titleRoutes = [];
    const seenSlugs = new Set();

    try {
      const rows = await fetchAllMediaRowsStable();
      for (const row of rows) {
        if (!row?.slug || seenSlugs.has(row.slug)) continue;
        seenSlugs.add(row.slug);

        const lastMod = row.updated_at || row.created_at || now;
        titleRoutes.push({
          url: `${siteUrl}/title/${row.slug}`,
          lastModified: new Date(lastMod),
          changeFrequency: 'weekly',
          priority: 0.85,
        });
      }
    } catch {
      // Keep empty array if DB fails temporarily
    }

    return titleRoutes;
  }

  // SITEMAP 2: All Celebrities — Cast & Directors (/person/...)
  if (sitemapId === 2) {
    const celebMap = new Map();

    for (const star of CORE_CELEB_FALLBACKS) {
      celebMap.set(star.id, {
        url: `${siteUrl}/person/${toPersonSlug(star.name, star.id)}`,
        lastModified: now,
        changeFrequency: 'monthly',
        priority: 0.8,
      });
    }

    try {
      const rows = await fetchAllMediaRowsStable();

      for (const row of rows) {
        const lastMod = new Date(row.updated_at || row.created_at || now);
        const primaryCast = parseJsonArray(row.cast_data);
        const secondaryCast = parseJsonArray(row.cast_members);
        const castArr = (primaryCast.length > 0 ? primaryCast : secondaryCast).slice(0, 12);
        const crewArr = parseJsonArray(row.crew_data)
          .filter((c) => ['Director', 'Creator', 'Writer', 'Producer'].includes(c?.job))
          .slice(0, 4);

        for (const person of [...castArr, ...crewArr]) {
          const pid = Number(person?.id || person?.person_id || person?.tmdb_id);
          const pname = person?.name || person?.full_name || person?.original_name;
          if (!pid || !pname || celebMap.has(pid)) continue;

          celebMap.set(pid, {
            url: `${siteUrl}/person/${toPersonSlug(pname, pid)}`,
            lastModified: lastMod,
            changeFrequency: 'monthly',
            priority: 0.75,
          });

          if (celebMap.size >= 45000) break;
        }

        if (celebMap.size >= 45000) break;
      }
    } catch {
      // Keep CORE_CELEB_FALLBACKS if DB fails
    }

    return Array.from(celebMap.values());
  }

  return [];
}
