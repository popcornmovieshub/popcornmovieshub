import { getSupabaseServer } from '../../lib/supabaseServer';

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

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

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

export async function GET() {
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://popcornmovieshub.vercel.app'
  ).replace(/\/$/, '');

  const now = new Date().toISOString();
  const celebMap = new Map();

  for (const star of CORE_CELEB_FALLBACKS) {
    celebMap.set(star.id, {
      url: `${siteUrl}/person/${toPersonSlug(star.name, star.id)}`,
      lastmod: now,
    });
  }

  try {
    const supabase = getSupabaseServer();
    const pageSize = 1000;
    let from = 0;

    while (true) {
      const { data, error } = await supabase
        .from('media_items')
        .select('id, updated_at, created_at, cast_data, cast_members, crew_data')
        .order('id', { ascending: true })
        .range(from, from + pageSize - 1);

      if (error || !data || data.length === 0) break;

      for (const row of data) {
        const lastmod = new Date(row.updated_at || row.created_at || now).toISOString();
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
            lastmod,
          });

          if (celebMap.size >= 45000) break;
        }

        if (celebMap.size >= 45000) break;
      }

      if (data.length < pageSize) break;
      from += pageSize;
      if (celebMap.size >= 45000) break;
    }
  } catch {
    // Keep CORE_CELEB_FALLBACKS if DB fails
  }

  const urlNodes = Array.from(celebMap.values())
    .map(
      (entry) => `  <url>
    <loc>${escapeXml(entry.url)}</loc>
    <lastmod>${entry.lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.75</priority>
  </url>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlNodes}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=43200',
    },
  });
}
