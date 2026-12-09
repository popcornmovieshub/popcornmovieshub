import { TITLES_PER_SITEMAP, getAllTitleEntries } from '../../lib/sitemapTitlesHelper';
import { CELEBS_PER_SITEMAP, getAllCelebEntries } from '../../lib/sitemapCelebsHelper';

export const revalidate = 86400;

export async function GET() {
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://popcornmovieshub.vercel.app'
  ).replace(/\/$/, '');

  const now = new Date().toISOString();

  const [allTitles, allCelebs] = await Promise.all([
    getAllTitleEntries(siteUrl),
    getAllCelebEntries(siteUrl),
  ]);

  const totalTitlePages = Math.max(1, Math.ceil(allTitles.length / TITLES_PER_SITEMAP));
  const totalCelebPages = Math.max(1, Math.ceil(allCelebs.length / CELEBS_PER_SITEMAP));

  const titleSitemapTags = [];
  for (let p = 1; p <= totalTitlePages; p++) {
    titleSitemapTags.push(`  <sitemap>
    <loc>${siteUrl}/sitemap-titles/${p}.xml</loc>
    <lastmod>${now}</lastmod>
  </sitemap>`);
  }

  const celebSitemapTags = [];
  for (let p = 1; p <= totalCelebPages; p++) {
    celebSitemapTags.push(`  <sitemap>
    <loc>${siteUrl}/sitemap-celebs/${p}.xml</loc>
    <lastmod>${now}</lastmod>
  </sitemap>`);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${siteUrl}/sitemap-pages.xml</loc>
    <lastmod>${now}</lastmod>
  </sitemap>
${titleSitemapTags.join('\n')}
${celebSitemapTags.join('\n')}
</sitemapindex>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=43200',
    },
  });
}
