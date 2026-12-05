import { getSupabaseServer } from './supabaseServer';

export function getTodayIstIso() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function normalizeLangCode(rawLang) {
  const l = String(rawLang || '').toLowerCase().trim();
  if (l === 'hi' || l === 'hindi') return 'hi';
  if (l === 'en' || l === 'english') return 'en';
  if (l === 'te' || l === 'telugu') return 'te';
  if (l === 'ta' || l === 'tamil') return 'ta';
  if (l === 'ml' || l === 'malayalam') return 'ml';
  if (l === 'kn' || l === 'kannada') return 'kn';
  return l;
}

function normalizeGenres(rawGenres) {
  if (Array.isArray(rawGenres)) {
    return rawGenres
      .map((g) => (typeof g === 'string' ? g : g?.name || ''))
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (typeof rawGenres === 'string' && rawGenres.trim()) {
    return rawGenres
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function isSeriesItem(item) {
  const t = String(item?.media_type || item?.type || '').toLowerCase().trim();
  const hasSeasons =
    Number(item?.seasons_count || 0) > 0 ||
    (Array.isArray(item?.seasons_data) && item.seasons_data.length > 0);
  return (
    hasSeasons ||
    ['tv', 'series', 'web_series', 'web series', 'tv_series', 'tv_show', 'reality', 'show'].includes(t)
  );
}

export function isRealityOrTalkShow(item) {
  const t = String(item?.media_type || item?.type || '').toLowerCase().trim();
  if (['tv_show', 'reality', 'talk', 'news'].includes(t)) return true;

  const genresLower = normalizeGenres(item?.genres).map((g) => g.toLowerCase());
  if (
    genresLower.includes('reality') ||
    genresLower.includes('talk') ||
    genresLower.includes('news')
  ) {
    return true;
  }

  const titleLower = String(item?.title || item?.name || '').toLowerCase();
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
  const rawDate = item?.release_date || item?.first_air_date || '';
  const releaseDate = rawDate ? String(rawDate).slice(0, 10) : '';
  const releaseYear =
    Number(item?.release_year || item?.year) ||
    (releaseDate ? Number(releaseDate.slice(0, 4)) : null);

  const currentYear = Number(todayIst.slice(0, 4));
  const statusLower = String(item?.status || '').toLowerCase().trim();

  // Never mark past-year titles (e.g., 2002) as upcoming
  const isPastYear = Boolean(releaseYear && releaseYear < currentYear);
  const isFutureDate = Boolean(releaseDate && releaseDate > todayIst);
  const isUnreleasedStatus =
    !isPastYear &&
    (!releaseDate || releaseDate > todayIst) &&
    ['rumored', 'planned', 'in production', 'post production'].includes(statusLower);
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

  const lang = normalizeLangCode(item?.original_language || item?.language);
  let industry = 'other';
  if (lang === 'hi') industry = 'bollywood';
  else if (lang === 'en') industry = 'hollywood';
  else if (['te', 'ta', 'ml', 'kn'].includes(lang)) industry = 'south';

  const popScore = Number(
    item?.popularity || item?.tmdb_popularity || item?.vote_count || imdbRating * 10 || 0
  );

  return {
    id: item.id,
    tmdb_id: item.tmdb_id || null,
    slug: item.slug,
    title: item.title || item.name,
    media_type: isSeriesItem(item) ? 'tv' : 'movie',
    poster_path: item.poster_path || null,
    poster_url: item.poster_url || item.poster || null,
    backdrop_path: item.backdrop_path || item.backdrop_url || null,
    release_date: releaseDate,
    release_year: releaseYear,
    original_language: lang,
    industry,
    genres: normalizeGenres(item.genres),
    popularity: popScore,
    displayRating,
    ratingSource,
    isUpcoming,
    status: item.status || '',
  };
}

export async function getHubCatalog({
  industry = 'all',
  mediaType = 'all',
  upcomingOnly = false,
} = {}) {
  const supabase = getSupabaseServer();
  const todayIst = getTodayIstIso();

  const { data, error } = await supabase
    .from('media_items')
    .select('*')
    .limit(800);

  if (error || !Array.isArray(data)) {
    return [];
  }

  return data
    .filter((row) => row?.slug && (row?.title || row?.name))
    .filter((row) => {
      if (mediaType === 'tv' && isRealityOrTalkShow(row)) return false;
      return true;
    })
    .map((row) => normalizeMediaCard(row, todayIst))
    .filter((item) => {
      if (industry === 'bollywood' && item.industry !== 'bollywood') return false;
      if (industry === 'hollywood' && item.industry !== 'hollywood') return false;
      if (industry === 'south' && item.industry !== 'south') return false;

      if (mediaType === 'movie' && item.media_type !== 'movie') return false;
      if (mediaType === 'tv' && item.media_type !== 'tv') return false;

      if (upcomingOnly && !item.isUpcoming) return false;
      return true;
    })
    .sort((a, b) => b.popularity - a.popularity);
}

export async function getReleasedTrending(limit = 12) {
  const supabase = getSupabaseServer();
  const todayIst = getTodayIstIso();

  const { data, error } = await supabase
    .from('media_items')
    .select('*')
    .limit(350);

  if (error || !Array.isArray(data)) {
    return [];
  }

  return data
    .filter((row) => row?.slug && (row?.title || row?.name) && !isRealityOrTalkShow(row))
    .map((row) => normalizeMediaCard(row, todayIst))
    .filter((item) => !item.isUpcoming)
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, limit);
}
