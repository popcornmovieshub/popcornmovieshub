import { getAdminSupabase } from '../../lib/agentEngine';

export const revalidate = 3600;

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

  const supabase = getAdminSupabase();
  const { data } = await supabase
    .from('web_stories')
    .select('slug, published_at, updated_at')
    .eq('publish_status', 'published')
    .eq('in_sitemap', true)
    .order('published_at', { ascending: false })
    .limit(1000);

  const urls = (data || [])
    .map(
      (row) => `  <url>
    <loc>${escapeXml(`${siteUrl}/web-stories/${row.slug}`)}</loc>
    <lastmod>${new Date(row.published_at || row.updated_at).toISOString()}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
  </url>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
