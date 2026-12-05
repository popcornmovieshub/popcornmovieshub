import { getSupabaseServer } from '../../lib/supabaseServer';
import { classifyContentType } from '../../lib/catalogQueries';
import SearchResultsClient from '../../components/SearchResultsClient';

export const dynamic = 'force-dynamic';

function normalizeRow(item) {
  const category = classifyContentType(item);
  const rawRating = Number(
    item.imdb_rating || item.tmdb_rating || item.vote_average || item.rating || 0
  );
  return {
    ...item,
    _category: category,
    media_type: category,
    release_year:
      item.release_year ||
      (item.release_date ? Number(String(item.release_date).slice(0, 4)) : null),
    imdb_rating: rawRating > 0 ? rawRating : null,
  };
}

function tmdbFetch(url, key) {
  const isBearer = String(key).length > 45;
  const finalUrl = isBearer
    ? url
    : `${url}${url.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(key)}`;
  const headers = isBearer ? { Authorization: `Bearer ${key}` } : {};
  return fetch(finalUrl, { headers, next: { revalidate: 3600 } });
}

async function searchTmdbPeople(query) {
  const apiKey =
    process.env.TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY ||
    process.env.TMDB_ACCESS_TOKEN ||
    process.env.TMDB_READ_ACCESS_TOKEN;

  if (!apiKey || !query) return [];

  try {
    const res = await tmdbFetch(
      `https://api.themoviedb.org/3/search/person?query=${encodeURIComponent(query)}&page=1`,
      apiKey
    );
    if (!res.ok) return [];
    const data = await res.json();

    return (data.results || [])
      .filter((p) => p?.id && p?.name)
      .slice(0, 12)
      .map((p) => {
        const knownFor = (p.known_for || [])
          .map((k) => k.title || k.name)
          .filter(Boolean)
          .slice(0, 2)
          .join(', ');

        return {
          id: Number(p.id),
          name: p.name,
          profilePath: p.profile_path || null,
          department: p.known_for_department || 'Acting',
          knownFor,
        };
      });
  } catch {
    return [];
  }
}

export async function generateMetadata({ searchParams }) {
  const resolvedParams = (await searchParams) || {};
  const q = String(resolvedParams.q || '').trim();

  return {
    title: q
      ? `Search "${q}" — Movies, Web Series, TV Shows & Celebrities | PopcornMoviesHub`
      : 'Search Movies, Web Series, TV Shows & Celebrities | PopcornMoviesHub',
    description:
      'Search Bollywood, South Indian, and Hollywood movies, scripted web series, TV shows, and celebrity profiles on PopcornMoviesHub.',
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({ searchParams }) {
  const resolvedParams = (await searchParams) || {};
  const rawQuery = String(resolvedParams.q || '').trim();
  const supabase = getSupabaseServer();

  if (!rawQuery) {
    const { data: trendingRows } = await supabase
      .from('media_items')
      .select('*')
      .limit(40);

    const scriptedTrending = (trendingRows || [])
      .filter((r) => r?.slug && (r?.title || r?.name))
      .map(normalizeRow)
      .filter((item) => item._category !== 'tv_show')
      .sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0))
      .slice(0, 12);

    return (
      <SearchResultsClient
        initialQuery=""
        trendingFallback={scriptedTrending}
      />
    );
  }

  const safePattern = rawQuery.replace(/[%_]/g, '');

  const [{ data: matchedRows }, celebs] = await Promise.all([
    supabase
      .from('media_items')
      .select('*')
      .ilike('title', `%${safePattern}%`)
      .limit(100),
    searchTmdbPeople(rawQuery),
  ]);

  const normalized = (matchedRows || [])
    .filter((r) => r?.slug && (r?.title || r?.name))
    .map(normalizeRow)
    .sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0));

  const movies = normalized.filter((item) => item._category === 'movie');
  const series = normalized.filter((item) => item._category === 'series');
  const tvShows = normalized.filter((item) => item._category === 'tv_show');

  return (
    <SearchResultsClient
      initialQuery={rawQuery}
      movies={movies}
      series={series}
      tvShows={tvShows}
      celebs={celebs}
    />
  );
}
