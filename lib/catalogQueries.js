import { unstable_cache } from 'next/cache';
import { getSupabaseServer } from './supabaseServer';

const CATALOG_CARD_COLUMNS = [
  'id',
  'tmdb_id',
  'slug',
  'title',
  'original_title',
  'media_type',
  'poster_path',
  'backdrop_path',
  'release_date',
  'release_year',
  'status',
  'imdb_rating',
  'tmdb_rating',
  'tmdb_votes',
  'original_language',
  'genres',
  'episodes_count',
  'seasons_count',
  'popularity',
  'is_upcoming',
  'revenue',
].join(', ');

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

function parseArrayField(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

function normalizeGenres(rawGenres) {
  return parseArrayField(rawGenres)
    .map((g) => (typeof g === 'string' ? g : g?.name || ''))
    .map((s) => s.trim())
    .filter(Boolean);
}

const TV_SHOW_KEYWORDS = [
  'bigg boss', 'khatron ke khiladi', 'indian idol', 'kapil sharma',
  'kaun banega crorepati', 'splitsvilla', 'roadies', 'shark tank',
  'masterchef', 'tonight show', 'daily show', 'late show', 'late night',
  'conan', 'saturday night live', 'crime patrol', 'savdhaan india',
  'taarak mehta', 'anupamaa', 'yeh rishta', 'kumkum bhagya',
  'kundali bhagya', 'bhagya lakshmi', 'ghum hai kisikey',
  'radha mohan', 'pyar ka pehla', 'pyaar ka pehla',
  'woh to hai albela', 'woh toh hai albela',
  'kabhi kabhi ittefaq', 'kabhi kabhie ittefaq',
  'faltu', 'geet hui sabse', 'balika vadhu', 'diya aur baati',
  'saath nibhaana', 'yeh hai mohabbatein', 'kasautii zindagii',
  'naagin', 'uddariyaan', 'parineetii', 'pandya store', 'imlie',
];

export function classifyContentType(item) {
  const rawType = String(item?.media_type || '').toLowerCase().trim();
  const hasSeasons = Number(item?.seasons_count || 0) > 0;

  const isEpisodic =
    hasSeasons ||
    ['tv', 'series', 'web_series', 'web series', 'tv_series', 'tv_show', 'tvshow', 'tv show', 'reality', 'talk', 'news', 'soap'].includes(rawType);

  if (!isEpisodic) return 'movie';

  if (['tv_show', 'tvshow', 'tv show', 'reality', 'talk', 'news', 'soap'].includes(rawType)) {
    return 'tv_show';
  }

  const genresLower = normalizeGenres(item?.genres).map((g) => g.toLowerCase());
  if (genresLower.some((g) => ['soap', 'reality', 'talk', 'news'].includes(g))) {
    return 'tv_show';
  }

  const titleLower = String(item?.title || item?.original_title || '').toLowerCase();
  if (TV_SHOW_KEYWORDS.some((kw) => titleLower.includes(kw))) {
    return 'tv_show';
  }

  if (!genresLower.includes('animation')) {
    const totalEps = Number(item?.episodes_count || 0);
    if (totalEps >= 60) {
      return 'tv_show';
    }
  }

  return 'series';
}

export function normalizeMediaCard(item, todayIst) {
  const rawDate = item?.release_date || '';
  const releaseDate = rawDate ? String(rawDate).slice(0, 10) : '';
  const releaseYear =
    Number(item?.release_year) ||
    (releaseDate ? Number(releaseDate.slice(0, 4)) : null);

  const currentYear = Number(todayIst.slice(0, 4));
  const statusLower = String(item?.status || '').toLowerCase().trim();

  const isPastYear = Boolean(releaseYear && releaseYear < currentYear);
  const isFutureDate = Boolean(releaseDate && releaseDate > todayIst);
  const isUnreleasedStatus =
    !isPastYear &&
    (!releaseDate || releaseDate > todayIst) &&
    ['rumored', 'planned', 'in production', 'post production'].includes(statusLower);
  const isFutureYearWithoutDate = !releaseDate && releaseYear && releaseYear > currentYear;

  const isUpcoming = isFutureDate || isUnreleasedStatus || isFutureYearWithoutDate;

  const imdbRating = Number(item?.imdb_rating || 0);
  const tmdbRating = Number(item?.tmdb_rating || 0);
  const tmdbVotes = Number(item?.tmdb_votes || 0);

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

  const lang = normalizeLangCode(item?.original_language);
  let industry = 'other';
  if (lang === 'hi') industry = 'bollywood';
  else if (lang === 'en') industry = 'hollywood';
  else if (['te', 'ta', 'ml', 'kn'].includes(lang)) industry = 'south';

  const popScore = Number(
    item?.popularity || item?.tmdb_votes || imdbRating * 10 || 0
  );

  return {
    id: item.id,
    tmdb_id: item.tmdb_id || null,
    slug: item.slug,
    title: item.title || item.original_title,
    media_type: classifyContentType(item),
    poster_path: item.poster_path || null,
    poster_url: item.poster_path || null,
    backdrop_path: item.backdrop_path || null,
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
    revenue: Number(item.revenue || 0),
  };
}

const getCachedNormalizedCatalog = unstable_cache(
  async (todayIst) => {
    const supabase = getSupabaseServer();
    const [batch1, batch2] = await Promise.all([
      supabase.from('media_items').select(CATALOG_CARD_COLUMNS).range(0, 999),
      supabase.from('media_items').select(CATALOG_CARD_COLUMNS).range(1000, 1999),
    ]);

    const rows1 = Array.isArray(batch1?.data) ? batch1.data : [];
    const rows2 = Array.isArray(batch2?.data) ? batch2.data : [];
    const combined = [...rows1, ...rows2];

    return combined
      .filter((row) => row?.slug && (row?.title || row?.original_title))
      .map((row) => normalizeMediaCard(row, todayIst))
      .sort((a, b) => b.popularity - a.popularity);
  },
  ['normalized-media-catalog-v4'],
  { revalidate: 3600 }
);

export async function getHubCatalog({
  industry = 'all',
  mediaType = 'all',
  upcomingOnly = false,
} = {}) {
  const todayIst = getTodayIstIso();
  const normalized = await getCachedNormalizedCatalog(todayIst);

  return normalized.filter((item) => {
    if (industry === 'bollywood' && item.industry !== 'bollywood') return false;
    if (industry === 'hollywood' && item.industry !== 'hollywood') return false;
    if (industry === 'south' && item.industry !== 'south') return false;

    if (mediaType === 'movie' && item.media_type !== 'movie') return false;
    if ((mediaType === 'series' || mediaType === 'tv') && item.media_type !== 'series') {
      return false;
    }
    if (mediaType === 'tv_show' && item.media_type !== 'tv_show') return false;
    if (mediaType === 'scripted' && item.media_type === 'tv_show') return false;

    if (upcomingOnly && !item.isUpcoming) return false;
    return true;
  });
}

export async function getReleasedTrending(limit = 12) {
  const todayIst = getTodayIstIso();
  const normalized = await getCachedNormalizedCatalog(todayIst);

  return normalized
    .filter((item) => !item.isUpcoming && item.media_type !== 'tv_show')
    .slice(0, limit);
}
