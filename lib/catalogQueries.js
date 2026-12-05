import { getSupabaseServer } from './supabaseServer';

export function getTodayIstIso() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date()); // YYYY-MM-DD
}

function normalizeGenres(rawGenres) {
  if (!Array.isArray(rawGenres)) return [];
  return rawGenres
    .map((g) => (typeof g === 'string' ? g : g?.name || ''))
    .map((s) => s.trim())
    .filter(Boolean);
}

function isSeriesItem(item) {
  const t = String(item?.media_type || '').toLowerCase().trim();
  const hasSeasons =
    Number(item?.seasons_count || 0) > 0 ||
    (Array.isArray(item?.seasons_data) && item.seasons_data.length > 0);
  return (
    hasSeasons ||
    ['tv', 'series', 'web_series', 'web series', 'tv_series', 'tv_show', 'reality', 'show'].includes(t)
  );
}

function isRealityOrNonScripted(item) {
  const t = String(item?.media_type || '').toLowerCase().trim();
  if (['tv_show', 'reality', 'talk', 'news'].includes(t)) return true;

  const genresLower = normalizeGenres(item?.genres).map((g) => g.toLowerCase());
  if (
    genresLower.includes('reality') ||
    genresLower.includes('talk') ||
    genresLower.includes('news')
  ) {
    return true;
  }

  const titleLower = String(item?.title || '').toLowerCase();
  const nonScriptedKeywords = [
    'bigg boss',
    'khatron ke khiladi',
    'indian idol',
    'kapil sharma',
    'kaun banega crorepati',
    'splitsvilla',
    'roadies',
    'shark tank',
    'masterchef',
    'tonight show',
    'daily show',
    'late show',
  ];
  return nonScriptedKeywords.some((kw) => titleLower.includes(kw));
}

export function normalizeMediaCard(item, todayIst) {
  const releaseDate = item?.release_date ? String(item.release_date).slice(0, 10) : '';
  const releaseYear =
    Number(item?.release_year) ||
    (releaseDate ? Number(releaseDate.slice(0, 4)) : null);

  const currentYear = Number(todayIst.slice(0, 4));
  const statusLower = String(item?.status || '').toLowerCase().trim();
  const isFutureDate = Boolean(releaseDate && releaseDate > todayIst);
  const isUnreleasedStatus = [
    'rumored',
    'planned',
    'in production',
    'post production',
  ].includes(statusLower);
  const isFutureYearWithoutDate = !releaseDate && releaseYear && releaseYear > currentYear;
  const isUpcoming = isFutureDate || isUnreleasedStatus || isFutureYearWithoutDate;

  const imdbRating = Number(item?.imdb_rating || 0);
  const tmdbRating = Number(item?.tmdb_rating || item?.vote_average || item?.rating || 0);
  const tmdbVotes = Number(item?.tmdb_votes || item?.vote_count || 0);

  let displayRating = null;
  let ratingSource = null;

  if (!isUpcoming) {
    if (imdbRating > 0) {
      displayRating = Number(imdbRating.toFixed(1));
      ratingSource = 'IMDb';
    } else if (tmdbRating > 0 && (tmdbVotes === 0 || tmdbVotes >= 5)) {
      displayRating = Number(tmdbRating.toFixed(1));
      ratingSource = 'TMDB';
    }
  }

  const lang = String(item?.original_language || '').toLowerCase().trim();
  let industry = 'other';
  if (lang === 'hi') industry = 'bollywood';
  else if (lang === 'en') industry = 'hollywood';
  else if (['te', 'ta', 'ml', 'kn'].includes(lang)) industry = 'south';

  return {
    id: item.id,
    tmdb_id: item.tmdb_id || null,
    slug: item.slug,
    title: item.title,
    media_type: isSeriesItem(item) ? 'tv' : 'movie',
    poster_path: item.poster_path || null,
    poster_url: item.poster_url || null,
    backdrop_path: item.backdrop_path || null,
    release_date: releaseDate,
    release_year: releaseYear,
    original_language: lang,
    industry,
    genres: normalizeGenres(item.genres),
    popularity: Number(item.popularity || 0),
    displayRating,
    ratingSource,
    isUpcoming,
    status: item.status || '',
  };
}

/**
 * Fetch catalog for dedicated Industry & Upcoming hubs
 * @param {Object} options
 * @param {'bollywood'|'hollywood'|'south'|'all'} options.industry
 * @param {'movie'|'tv'|'all'} options.mediaType
 * @param {boolean} options.upcomingOnly
 */
export async function getHubCatalog({
  industry = 'all',
  mediaType = 'all',
  upcomingOnly = false,
} = {}) {
  const supabase = getSupabaseServer();
  const todayIst = getTodayIstIso();

  let query = supabase
    .from('media_items')
    .select(
      'id, tmdb_id, slug, title, media_type, poster_path, poster_url, backdrop_path, release_date, release_year, original_language, genres, popularity, imdb_rating, tmdb_rating, tmdb_votes, seasons_count, status'
    )
    .order('popularity', { ascending: false, nullsFirst: false })
    .limit(600);

  if (industry === 'bollywood') {
    query = query.eq('original_language', 'hi');
  } else if (industry === 'hollywood') {
    query = query.eq('original_language', 'en');
  } else if (industry === 'south') {
    query = query.in('original_language', ['te', 'ta', 'ml', 'kn']);
  }

  const { data, error } = await query;
  if (error || !Array.isArray(data)) {
    return [];
  }

  return data
    .filter((row) => row?.slug && row?.title)
    .filter((row) => {
      const series = isSeriesItem(row);
      if (mediaType === 'movie') return !series;
      if (mediaType === 'tv') return series && !isRealityOrNonScripted(row);
      return true;
    })
    .map((row) => normalizeMediaCard(row, todayIst))
    .filter((item) => (upcomingOnly ? item.isUpcoming : true));
}

/**
 * Fetch ONLY released titles for Homepage Trending (blocks unreleased movies like Avengers: Doomsday)
 */
export async function getReleasedTrending(limit = 12) {
  const supabase = getSupabaseServer();
  const todayIst = getTodayIstIso();

  const { data } = await supabase
    .from('media_items')
    .select(
      'id, tmdb_id, slug, title, media_type, poster_path, poster_url, backdrop_path, release_date, release_year, original_language, genres, popularity, imdb_rating, tmdb_rating, tmdb_votes, seasons_count, status'
    )
    .order('popularity', { ascending: false, nullsFirst: false })
    .limit(120);

  return (data || [])
    .filter((row) => row?.slug && row?.title)
    .map((row) => normalizeMediaCard(row, todayIst))
    .filter((item) => !item.isUpcoming)
    .slice(0, limit);
}
