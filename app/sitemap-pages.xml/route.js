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

  const staticRoutes = [
    { path: '', priority: '1.0', changefreq: 'daily' },
    { path: '/browse', priority: '0.95', changefreq: 'daily' },
    { path: '/bollywood-movies', priority: '0.9', changefreq: 'daily' },
    { path: '/bollywood-series', priority: '0.9', changefreq: 'daily' },
    { path: '/hollywood-movies', priority: '0.9', changefreq: 'daily' },
    { path: '/hollywood-series', priority: '0.9', changefreq: 'daily' },
    { path: '/south-movies', priority: '0.9', changefreq: 'daily' },
    { path: '/upcoming', priority: '0.9', changefreq: 'daily' },
    { path: '/tv-shows', priority: '0.85', changefreq: 'daily' },
    { path: '/celebs', priority: '0.85', changefreq: 'daily' },
    { path: '/awards', priority: '0.8', changefreq: 'weekly' },
  ];

  const yearRoutes = [];
  for (let yr = 2027; yr >= 2015; yr--) {
    yearRoutes.push({
      path: `/year/${yr}`,
      priority: yr >= 2025 ? '0.85' : '0.7',
      changefreq: yr >= 2025 ? 'daily' : 'monthly',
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
    path: `/genre/${g}`,
    priority: '0.8',
    changefreq: 'weekly',
  }));

  const allUrls = [...staticRoutes, ...yearRoutes, ...genreRoutes];

  const urlNodes = allUrls
    .map(
      (r) => `  <url>
    <loc>${escapeXml(`${siteUrl}${r.path}`)}</loc>
    <lastmod>${now}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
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
