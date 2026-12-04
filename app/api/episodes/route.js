import { NextResponse } from 'next/server';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  let tmdbId = searchParams.get('tmdbId');
  const season = searchParams.get('season');
  const title = searchParams.get('title');
  const year = searchParams.get('year');

  if (!season) {
    return NextResponse.json({ episodes: [] }, { status: 400 });
  }

  const apiKey = process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ episodes: [] }, { status: 200 });
  }

  try {
    if ((!tmdbId || tmdbId === 'null' || tmdbId === 'undefined') && title) {
      const yParam = year ? `&first_air_date_year=${encodeURIComponent(year)}` : '';
      const sRes = await fetch(
        `https://api.themoviedb.org/3/search/tv?api_key=${apiKey}&query=${encodeURIComponent(title)}${yParam}`,
        { next: { revalidate: 86400 } }
      );
      if (sRes.ok) {
        const sJson = await sRes.json();
        tmdbId = sJson.results?.[0]?.id || null;
      }
    }

    if (!tmdbId) {
      return NextResponse.json({ episodes: [] }, { status: 200 });
    }

    const res = await fetch(
      `https://api.themoviedb.org/3/tv/${encodeURIComponent(tmdbId)}/season/${encodeURIComponent(season)}?api_key=${apiKey}`,
      { next: { revalidate: 86400 } }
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
