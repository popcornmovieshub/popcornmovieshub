import { getAdminSupabase } from '../../../lib/agentEngine';

export const revalidate = 3600;

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function GET(_request, { params }) {
  const resolvedParams = await params;
  const slug = String(resolvedParams?.slug || '').trim();
  if (!slug) return new Response('Not Found', { status: 404 });

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://popcornmovieshub.vercel.app'
  ).replace(/\/$/, '');

  const supabase = getAdminSupabase();
  const { data: story } = await supabase
    .from('web_stories')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();

  if (!story) return new Response('Story Not Found', { status: 404 });

  const storyUrl = `${siteUrl}/web-stories/${encodeURIComponent(story.slug)}`;
  const targetUrl = `${siteUrl}${story.target_path}`;
  const publisherLogo = `${siteUrl}/icon`;
  const slides = Array.isArray(story.slides_json) ? story.slides_json : [];
  const robotsTag = story.publish_status === 'published' ? 'index, follow' : 'noindex, follow';

  const ctaLabel =
    story.entity_type === 'person'
      ? `View ${story.title} Full Profile`
      : 'View Full Cast & OTT Info';

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Article',
    mainEntityOfPage: { '@type': 'WebPage', '@id': storyUrl },
    headline: story.headline,
    image: [story.poster_url],
    datePublished: new Date(story.published_at || story.created_at).toISOString(),
    dateModified: new Date(story.updated_at).toISOString(),
    author: { '@type': 'Organization', name: 'PopcornMoviesHub' },
    publisher: {
      '@type': 'Organization',
      name: 'PopcornMoviesHub',
      logo: { '@type': 'ImageObject', url: publisherLogo, width: 96, height: 96 },
    },
    description: story.description || story.headline,
  });

  const pagesHtml = slides
    .map((slide, idx) => {
      const isFirst = idx === 0;
      const isLast = idx === slides.length - 1;
      const headingTag = isFirst
        ? `<h1>${escapeHtml(slide.heading)}</h1>`
        : `<h2>${escapeHtml(slide.heading)}</h2>`;
      const bodyHtml = slide.body ? `<p>${escapeHtml(slide.body)}</p>` : '';
      const bulletsHtml =
        Array.isArray(slide.bullets) && slide.bullets.length > 0
          ? `<ul>${slide.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
          : '';
      const outlinkHtml = isLast
        ? `<amp-story-page-outlink layout="nodisplay"><a href="${escapeHtml(targetUrl)}">${escapeHtml(ctaLabel)}</a></amp-story-page-outlink>`
        : '';

      return `    <amp-story-page id="slide-${idx + 1}">
      <amp-story-grid-layer template="fill">
        <amp-img src="${escapeHtml(slide.image || story.poster_url)}" width="720" height="1280" layout="responsive" alt="${escapeHtml(slide.heading)}"></amp-img>
      </amp-story-grid-layer>
      <amp-story-grid-layer template="vertical" class="scrim-bottom">
        <span class="badge">${escapeHtml(slide.badge || 'Trending')}</span>
        ${headingTag}
        <div class="meta-box">
          ${bodyHtml}
          ${bulletsHtml}
        </div>
      </amp-story-grid-layer>
      ${outlinkHtml}
    </amp-story-page>`;
    })
    .join('\n');

  const html = `<!doctype html>
<html amp lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(story.headline)} | PopcornMoviesHub</title>
  <meta name="description" content="${escapeHtml(story.description || story.headline)}">
  <meta name="robots" content="${robotsTag}">
  <link rel="canonical" href="${escapeHtml(storyUrl)}">
  <meta name="viewport" content="width=device-width,minimum-scale=1,initial-scale=1">
  <script async src="https://cdn.ampproject.org/v0.js"></script>
  <script async custom-element="amp-story" src="https://cdn.ampproject.org/v0/amp-story-1.0.js"></script>
  <style amp-boilerplate>body{-webkit-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-moz-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-ms-animation:-amp-start 8s steps(1,end) 0s 1 normal both;animation:-amp-start 8s steps(1,end) 0s 1 normal both}@-webkit-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-moz-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-ms-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-o-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}</style><noscript><style amp-boilerplate>body{-webkit-animation:none;-moz-animation:none;-ms-animation:none;animation:none}</style></noscript>
  <script type="application/ld+json">${jsonLd}</script>
  <style amp-custom>
    amp-story { font-family: system-ui, -apple-system, sans-serif; color: #ffffff; }
    .scrim-bottom {
      background: linear-gradient(to top, rgba(0,0,0,0.94) 0%, rgba(0,0,0,0.68) 48%, rgba(0,0,0,0.12) 100%);
      display: flex; flex-direction: column; justify-content: flex-end; padding: 28px 22px 46px;
    }
    .badge {
      display: inline-block; background: #facc15; color: #09090b; font-weight: 800;
      font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em;
      padding: 5px 10px; border-radius: 6px; margin-bottom: 12px; align-self: flex-start;
    }
    h1 { font-size: 28px; line-height: 1.2; margin: 0 0 12px; font-weight: 800; }
    h2 { font-size: 22px; line-height: 1.25; margin: 0 0 12px; font-weight: 800; color: #facc15; }
    p { font-size: 15px; line-height: 1.5; margin: 0; color: #f4f4f5; }
    ul { margin: 6px 0 0; padding-left: 18px; font-size: 15px; line-height: 1.55; color: #f4f4f5; }
    .meta-box {
      background: rgba(24, 24, 27, 0.85); border-left: 4px solid #facc15;
      padding: 13px 15px; border-radius: 8px;
    }
  </style>
</head>
<body>
  <amp-story standalone title="${escapeHtml(story.title)}" publisher="PopcornMoviesHub" publisher-logo-src="${escapeHtml(publisherLogo)}" poster-portrait-src="${escapeHtml(story.poster_url)}">
${pagesHtml}
  </amp-story>
</body>
</html>`;

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
