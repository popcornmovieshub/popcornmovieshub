import { TITLES_PER_SITEMAP, getAllTitleEntries } from '../../../lib/sitemapTitlesHelper';

export const revalidate = 86400;

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET(_request, { params }) {
  const resolvedParams = await params;
  const rawPage = String(resolvedParams?.page || '').replace(/\.xml$/i, '');
  const pageNum = Number(rawPage);

  if (!Number.isInteger(pageNum) || pageNum < 1) {
    return new Response('Not Found', { status: 404 });
  }

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://popcornmovieshub.vercel.app'
  ).replace(/\/$/, '');

  const allTitles = await getAllTitleEntries(siteUrl);
  const start = (pageNum - 1) * TITLES_PER_SITEMAP;
  const slice = allTitles.slice(start, start + TITLES_PER_SITEMAP);

  if (slice.length === 0 && pageNum > 1) {
    return new Response('Not Found', { status: 404 });
  }

  const urlNodes = slice
    .map(
      (entry) => `  <url>
    <loc>${escapeXml(entry.url)}</loc>
    <lastmod>${entry.lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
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
