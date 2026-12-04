import { getSupabaseServer } from '../../lib/supabaseServer';
import SearchResultsClient from '../../components/SearchResultsClient';

export const dynamic = 'force-dynamic';

const TV_REALITY_KEYWORDS = ['reality', 'talk', 'news', 'game show', 'soap', 'documentary'];

function classifyMediaItem(item) {
  const t = String(item?.media_type || '').toLowerCase().trim();
  const hasSeasons =
    Number(item?.seasons_count || 0) > 0 ||
    (Array.isArray(item?.seasons_data) && item.seasons_data.length > 0);

  const isSeriesType =
    hasSeasons ||
    t === 'tv' ||
    t === 'series' ||
    t === 'web_series' ||
    t === 'web series' ||
    t === 'tv_series' ||
    t === 'tv_show' ||
    t === 'reality' ||
    t === 'show';

  if (!isSeriesType) return 'movie';

  if (t === 'tv_show' || t === 'reality') return 'tv_show';

  const genresList = Array.isArray(item?.genres)
    ? item.genres.map((g) => (typeof g === 'string' ? g : g?.name || ''))
    : typeof item?.genres === 'string'
    ? item.genres.split(',')
    : [];

  const isReality = genresList.some((g) =>
    TV_REALITY_KEYWORDS.some((kw) => g.toLowerCase().includes(kw))
  );

  return isReality ? 'tv_show' : 'series';
}

function normalizeRow(item) {
  return {
    ...item,
    _category: classifyMediaItem(item),
    release_year:
      item.release_year ||
      (item.release_date ? Number(String(item.release_date).slice(0, 4)) : null),
    imdb_rating: item.imdb_rating || item.tmdb_rating || item.vote_average || item.rating || null,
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

    return (data.results || []).slice(0, 12).map((p) => {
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
      ? `Search "${q}" — Movies, Web Series & Celebrities | PopcornMoviesHub`
      : 'Search Movies, Web Series, TV Shows & Celebrities | PopcornMoviesHub',
    description:
      'Search Bollywood, South Indian, and Hollywood movies, scripted web series, reality TV shows, and actor biographies.',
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
      .order('popularity', { ascending: false, nullsFirst: false })
      .limit(12);

    return (
      <SearchResultsClient
        initialQuery=""
        trendingFallback={(trendingRows || []).map(normalizeRow)}
      />
    );
  }

  const safePattern = rawQuery.replace(/[%_]/g, '');

  const [{ data: matchedRows }, celebs] = await Promise.all([
    supabase
      .from('media_items')
      .select('*')
      .ilike('title', `%${safePattern}%`)
      .order('popularity', { ascending: false, nullsFirst: false })
      .limit(80),
    searchTmdbPeople(rawQuery),
  ]);

  const normalized = (matchedRows || []).map(normalizeRow);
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
