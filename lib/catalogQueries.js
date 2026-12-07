import { unstable_cache } from 'next/cache';
import { getSupabaseServer } from './supabaseServer';

const CATALOG_CARD_COLUMNS = [
  'id',
  'tmdb_id',
  'slug',
  'title',
  'name',
  'media_type',
  'poster_path',
  'poster_url',
  'backdrop_path',
  'backdrop_url',
  'release_date',
  'first_air_date',
  'release_year',
  'status',
  'imdb_rating',
  'tmdb_rating',
  'vote_average',
  'tmdb_votes',
  'vote_count',
  'original_language',
  'genres',
  'networks',
  'episodes_count',
  'seasons_count',
  'popularity',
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

function getNetworkNames(item) {
  return parseArrayField(item?.networks || item?.network || item?.channel)
    .map((n) => (typeof n === 'string' ? n : n?.name || ''))
    .map((s) => s.toLowerCase().trim())
    .filter(Boolean);
}

function getEpisodeStats(item) {
  const direct = Number(
    item?.episodes_count || item?.number_of_episodes || item?.total_episodes || 0
  );
  const seasons = parseArrayField(item?.seasons_data || item?.seasons);
  let sumEps = 0;
  let maxSeasonEps = 0;
  for (const s of seasons) {
    if (Number(s?.season_number ?? 1) === 0) continue;
    const c = Number(s?.episode_count || 0);
    sumEps += c;
    if (c > maxSeasonEps) maxSeasonEps = c;
  }
  return {
    totalEps: Math.max(direct, sumEps),
    maxSeasonEps: Math.max(direct, maxSeasonEps),
  };
}

const TV_BROADCAST_NETWORKS = [
  'starplus', 'star plus', 'zee tv', 'colors', 'sony entertainment',
  'sony sab', 'sab tv', 'star bharat', '&tv', 'dangal', 'life ok',
  'star one', 'dd national', 'star maa', 'zee telugu', 'etv',
  'gemini tv', 'sun tv', 'star vijay', 'zee tamil', 'asianet',
  'mazhavil manorama', 'colors kannada', 'zee kannada', 'star pravah',
  'zee marathi', 'star jalsha', 'zee bangla',
];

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
  const rawType = String(item?.media_type || item?.type || '').toLowerCase().trim();
  const seasonsArr = parseArrayField(item?.seasons_data || item?.seasons);
  const hasSeasons = Number(item?.seasons_count || 0) > 0 || seasonsArr.length > 0;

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

  const networks = getNetworkNames(item);
  if (networks.some((net) => TV_BROADCAST_NETWORKS.some((tvNet) => net.includes(tvNet)))) {
    return 'tv_show';
  }

  const titleLower = String(item?.title || item?.name || '').toLowerCase();
  if (TV_SHOW_KEYWORDS.some((kw) => titleLower.includes(kw))) {
    return 'tv_show';
  }

  if (!genresLower.includes('animation')) {
    const { totalEps, maxSeasonEps } = getEpisodeStats(item);
    if (maxSeasonEps >= 45 || totalEps >= 60) {
      return 'tv_show';
    }
  }

  return 'series';
}

export function normalizeMediaCard(item, todayIst) {
  const rawDate = item?.release_date || item?.first_air_date || '';
  const releaseDate = rawDate ? String(rawDate).slice(0, 10) : '';
  const releaseYear =
    Number(item?.release_year || item?.year) ||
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
    media_type: classifyContentType(item),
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
    revenue: Number(item.revenue || 0),
  };
}

const getCachedNormalizedCatalog = unstable_cache(
  async (todayIst) => {
    const supabase = getSupabaseServer();
    let [batch1, batch2] = await Promise.all([
      supabase.from('media_items').select(CATALOG_CARD_COLUMNS).range(0, 999),
      supabase.from('media_items').select(CATALOG_CARD_COLUMNS).range(1000, 1999),
    ]);

    if (batch1?.error || batch2?.error) {
      [batch1, batch2] = await Promise.all([
        supabase.from('media_items').select('*').range(0, 999),
        supabase.from('media_items').select('*').range(1000, 1999),
      ]);
    }

    const rows1 = Array.isArray(batch1?.data) ? batch1.data : [];
    const rows2 = Array.isArray(batch2?.data) ? batch2.data : [];
    const combined = [...rows1, ...rows2];

    return combined
      .filter((row) => row?.slug && (row?.title || row?.name))
      .map((row) => normalizeMediaCard(row, todayIst))
      .sort((a, b) => b.popularity - a.popularity);
  },
  ['normalized-media-catalog-v3'],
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
