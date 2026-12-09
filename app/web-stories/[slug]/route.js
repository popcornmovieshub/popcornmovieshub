import { getAdminSupabase } from '../../../lib/agentEngine';

export const revalidate = 300;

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
  const industryLabel = escapeHtml(story.industry || 'Entertainment');

  const ctaLabel =
    story.entity_type === 'person'
      ? `Read Full ${story.title} Profile`
      : 'Full Cast, OTT & Release Details';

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
      const slideNum = `${idx + 1}/${slides.length}`;

      const headingTag = isFirst
        ? `<h1 class="hero-title">${escapeHtml(slide.heading)}</h1>`
        : `<h2 class="slide-title">${escapeHtml(slide.heading)}</h2>`;

      const bodyHtml = slide.body
        ? `<p class="editorial-copy">${escapeHtml(slide.body)}</p>`
        : '';

      const chipsHtml =
        Array.isArray(slide.bullets) && slide.bullets.length > 0
          ? `<div class="chip-grid">${slide.bullets
              .map((b) => `<span class="cast-chip">${escapeHtml(b)}</span>`)
              .join('')}</div>`
          : '';

      const outlinkHtml = isLast
        ? `<amp-story-page-outlink layout="nodisplay" theme="dark"><a href="${escapeHtml(targetUrl)}">${escapeHtml(ctaLabel)}</a></amp-story-page-outlink>`
        : '';

      return `    <amp-story-page id="slide-${idx + 1}">
      <amp-story-grid-layer template="fill">
        <amp-img src="${escapeHtml(slide.image || story.poster_url)}" width="720" height="1280" layout="responsive" alt="${escapeHtml(slide.heading)}"></amp-img>
      </amp-story-grid-layer>
      <amp-story-grid-layer template="fill">
        <div class="editorial-shell ${isLast ? 'has-cta' : ''}">
          <div class="top-news-bar">
            <span class="brand-pill"><span class="live-dot"></span>POPCORNMOVIESHUB</span>
            <span class="section-pill">${industryLabel} • ${slideNum}</span>
          </div>
          <div class="bottom-editorial-card" animate-in="fly-in-bottom" animate-in-duration="0.5s">
            <div class="kicker-row">
              <span class="kicker-tag">${escapeHtml(slide.badge || 'Trending')}</span>
            </div>
            ${headingTag}
            <div class="story-divider"></div>
            ${bodyHtml}
            ${chipsHtml}
          </div>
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
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap">
  <script async src="https://cdn.ampproject.org/v0.js"></script>
  <script async custom-element="amp-story" src="https://cdn.ampproject.org/v0/amp-story-1.0.js"></script>
  <style amp-boilerplate>body{-webkit-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-moz-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-ms-animation:-amp-start 8s steps(1,end) 0s 1 normal both;animation:-amp-start 8s steps(1,end) 0s 1 normal both}@-webkit-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-moz-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-ms-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-o-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}</style><noscript><style amp-boilerplate>body{-webkit-animation:none;-moz-animation:none;-ms-animation:none;animation:none}</style></noscript>
  <script type="application/ld+json">${jsonLd}</script>
  <style amp-custom>
    amp-story {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #ffffff;
    }
    .editorial-shell {
      width: 100%;
      height: 100%;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 46px 18px 34px;
      background: linear-gradient(
        180deg,
        rgba(8, 8, 12, 0.62) 0%,
        rgba(8, 8, 12, 0.05) 26%,
        rgba(8, 8, 12, 0.12) 52%,
        rgba(8, 8, 12, 0.88) 76%,
        rgba(5, 5, 8, 0.98) 100%
      );
    }
    .editorial-shell.has-cta {
      padding-bottom: 66px;
    }
    .top-news-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      width: 100%;
    }
    .brand-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(12, 12, 16, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.16);
      color: #ffffff;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.08em;
      padding: 5px 10px;
      border-radius: 999px;
    }
    .live-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #facc15;
      display: inline-block;
    }
    .section-pill {
      background: rgba(12, 12, 16, 0.65);
      border: 1px solid rgba(250, 204, 21, 0.35);
      color: #fde047;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      padding: 4px 9px;
      border-radius: 999px;
    }
    .bottom-editorial-card {
      width: 100%;
      box-sizing: border-box;
      background: rgba(14, 14, 19, 0.82);
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-top: 3px solid #facc15;
      border-radius: 16px;
      padding: 16px 16px 18px;
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.65);
    }
    .kicker-row {
      display: flex;
      align-items: center;
      margin-bottom: 8px;
    }
    .kicker-tag {
      display: inline-block;
      background: #facc15;
      color: #09090b;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      padding: 3px 9px;
      border-radius: 4px;
    }
    .hero-title {
      font-size: 25px;
      line-height: 1.18;
      font-weight: 800;
      color: #ffffff;
      margin: 0 0 10px;
      letter-spacing: -0.02em;
    }
    .slide-title {
      font-size: 20px;
      line-height: 1.22;
      font-weight: 800;
      color: #ffffff;
      margin: 0 0 10px;
      letter-spacing: -0.015em;
    }
    .story-divider {
      width: 36px;
      height: 2px;
      background: #facc15;
      margin-bottom: 10px;
      border-radius: 2px;
    }
    .editorial-copy {
      font-size: 14px;
      line-height: 1.52;
      font-weight: 500;
      color: #e4e4e7;
      margin: 0;
    }
    .chip-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      margin-top: 10px;
    }
    .cast-chip {
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(250, 204, 21, 0.35);
      color: #fef9c3;
      font-size: 12.5px;
      font-weight: 600;
      padding: 5px 11px;
      border-radius: 999px;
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
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
    },
  });
}
