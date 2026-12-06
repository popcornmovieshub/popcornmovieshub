import { NextResponse } from 'next/server';
import { getSupabaseServer } from '../../../lib/supabaseServer';

function extractYoutubeKey(rawVal) {
  if (!rawVal) return null;
  const str = String(rawVal).trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;
  const m = str.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function tmdbGet(url, apiKey) {
  const isBearer = String(apiKey).length > 45;
  const finalUrl = isBearer
    ? url
    : `${url}${url.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(apiKey)}`;
  return fetch(finalUrl, {
    headers: isBearer ? { Authorization: `Bearer ${apiKey}` } : {},
    next: { revalidate: 86400 },
  });
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get('slug') || '';
  const title = searchParams.get('title') || '';
  const year = searchParams.get('year') || '';
  const mediaType = searchParams.get('type') === 'movie' ? 'movie' : 'tv';
  let tmdbId = searchParams.get('tmdbId') || '';

  // 1. Check Supabase first if slug is provided
  if (slug) {
    try {
      const supabase = getSupabaseServer();
      const { data: row } = await supabase
        .from('media_items')
        .select('tmdb_id, trailer_key, trailer_url, youtube_id, media_type')
        .eq('slug', slug)
        .maybeSingle();

      if (row) {
        const dbKey = extractYoutubeKey(row.trailer_key || row.trailer_url || row.youtube_id);
        if (dbKey) {
          return NextResponse.json({ youtubeKey: dbKey });
        }
        if (row.tmdb_id) {
          tmdbId = String(row.tmdb_id);
        }
      }
    } catch {}
  }

  const apiKey =
    process.env.TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY ||
    process.env.TMDB_ACCESS_TOKEN ||
    process.env.TMDB_READ_ACCESS_TOKEN ||
    '';

  if (!apiKey) {
    return NextResponse.json({ youtubeKey: null });
  }

  try {
    // 2. If tmdbId is missing, search TMDB by title + year to find exact TMDB ID
    if (!tmdbId && title) {
      const searchUrl = `https://api.themoviedb.org/3/search/multi?query=${encodeURIComponent(title)}&page=1`;
      const sRes = await tmdbGet(searchUrl, apiKey);
      if (sRes.ok) {
        const sData = await sRes.json();
        const hits = (sData?.results || []).filter((r) => r.media_type === 'movie' || r.media_type === 'tv');
        const yearMatch = year
          ? hits.find((r) => String(r.release_date || r.first_air_date || '').startsWith(String(year)))
          : null;
        const best = yearMatch || hits[0];
        if (best?.id) {
          tmdbId = String(best.id);
        }
      }
    }

    // 3. Fetch official YouTube trailer key from TMDB videos endpoint
    if (tmdbId) {
      for (const seg of [mediaType, mediaType === 'movie' ? 'tv' : 'movie']) {
        const vRes = await tmdbGet(`https://api.themoviedb.org/3/${seg}/${tmdbId}/videos`, apiKey);
        if (!vRes.ok) continue;
        const vData = await vRes.json();
        const results = vData?.results || [];
        const yt =
          results.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
          results.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
          results.find((v) => v.site === 'YouTube' && v.type === 'Teaser') ||
          results.find((v) => v.site === 'YouTube');

        if (yt?.key) {
          return NextResponse.json({ youtubeKey: yt.key });
        }
      }
    }
  } catch {}

  return NextResponse.json({ youtubeKey: null });
}
