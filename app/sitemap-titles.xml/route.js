import { getSupabaseServer } from '../../lib/supabaseServer';

export const revalidate = 86400;

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://popcornmovieshub.vercel.app'
  ).replace(/\/$/, '');

  const now = new Date().toISOString();
  const seenSlugs = new Set();
  const urlNodes = [];

  try {
    const supabase = getSupabaseServer();
    const pageSize = 1000;
    let from = 0;

    while (true) {
      const { data, error } = await supabase
        .from('media_items')
        .select('id, slug, updated_at, created_at')
        .order('id', { ascending: true })
        .range(from, from + pageSize - 1);

      if (error || !data || data.length === 0) break;

      for (const row of data) {
        if (!row?.slug || seenSlugs.has(row.slug)) continue;
        seenSlugs.add(row.slug);

        const lastMod = new Date(row.updated_at || row.created_at || now).toISOString();
        urlNodes.push(`  <url>
    <loc>${escapeXml(`${siteUrl}/title/${row.slug}`)}</loc>
    <lastmod>${lastMod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
  </url>`);
      }

      if (data.length < pageSize) break;
      from += pageSize;
      if (seenSlugs.size >= 45000) break;
    }
  } catch {
    // Return valid empty urlset if DB fails temporarily
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlNodes.join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=43200',
    },
  });
}
