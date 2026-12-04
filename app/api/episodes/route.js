import { NextResponse } from 'next/server';

function tmdbFetch(url, key) {
  const isBearer = String(key).length > 45;
  const finalUrl = isBearer
    ? url
    : `${url}${url.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(key)}`;
  const headers = isBearer ? { Authorization: `Bearer ${key}` } : {};
  return fetch(finalUrl, { headers, next: { revalidate: 86400 } });
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  let tmdbId = searchParams.get('tmdbId');
  const season = searchParams.get('season');
  const title = searchParams.get('title');
  const year = searchParams.get('year');

  if (!season) {
    return NextResponse.json({ episodes: [] }, { status: 400 });
  }

  const apiKey =
    process.env.TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY ||
    process.env.TMDB_ACCESS_TOKEN ||
    process.env.TMDB_READ_ACCESS_TOKEN;

  if (!apiKey) {
    return NextResponse.json({ episodes: [], missingKey: true }, { status: 200 });
  }

  try {
    if ((!tmdbId || tmdbId === 'null' || tmdbId === 'undefined') && title) {
      const yParam = year ? `&first_air_date_year=${encodeURIComponent(year)}` : '';
      const sRes = await tmdbFetch(
        `https://api.themoviedb.org/3/search/tv?query=${encodeURIComponent(title)}${yParam}`,
        apiKey
      );
      if (sRes.ok) {
        const sJson = await sRes.json();
        tmdbId = sJson.results?.[0]?.id || null;
      }
    }

    if (!tmdbId) {
      return NextResponse.json({ episodes: [] }, { status: 200 });
    }

    const res = await tmdbFetch(
      `https://api.themoviedb.org/3/tv/${encodeURIComponent(tmdbId)}/season/${encodeURIComponent(season)}`,
      apiKey
    );
    if (!res.ok) {
      return NextResponse.json({ episodes: [] }, { status: 200 });
    }
    const data = await res.json();
    const episodes = (data.episodes || []).map((ep) => ({
      id: ep.id,
      episode_number: ep.episode_number,
      name: ep.name || `Episode ${ep.episode_number}`,
      overview: ep.overview || '',
      air_date: ep.air_date || '',
      runtime: ep.runtime || null,
      still_path: ep.still_path || null,
      vote_average: ep.vote_average || 0,
    }));

    return NextResponse.json({ episodes });
  } catch {
    return NextResponse.json({ episodes: [] }, { status: 200 });
  }
}
