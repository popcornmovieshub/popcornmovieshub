import { createClient } from '@supabase/supabase-js';

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const OMDB_API_KEY = process.env.OMDB_API_KEY;
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const REVALIDATE_URL = process.env.SITE_REVALIDATE_URL;
const REVALIDATE_SECRET = process.env.REVALIDATE_SECRET;

if (!TMDB_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('Missing required environment variables.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

const BLOCKED_KEYWORDS = [
  'erotic', 'softcore', 'porn', 'xxx', 'uncensored', 'ullu', 'altbalaji',
  'hot web series', 'bold scene', 'seduction', 'adult film', 'stripper'
];

function isSafeContent(item) {
  if (item.adult === true) return false;
  const text = `${item.title || ''} ${item.name || ''} ${item.overview || ''}`.toLowerCase();
  return !BLOCKED_KEYWORDS.some((word) => text.includes(word));
}

function createUniqueSlug(title, releaseDate, tmdbId) {
  const year = releaseDate ? releaseDate.slice(0, 4) : 'tba';
  const cleanTitle = (title || 'untitled')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${cleanTitle}-${year}-${tmdbId}`;
}

async function resolveBestTrailer(videos = []) {
  const ytVideos = videos.filter((v) => v.site === 'YouTube' && v.key);
  if (ytVideos.length === 0) return { key: null, isEmbeddable: false };

  const sorted = [...ytVideos].sort((a, b) => {
    const score = (v) => {
      if (v.type === 'Trailer' && v.official) return 4;
      if (v.type === 'Trailer') return 3;
      if (v.type === 'Teaser' && v.official) return 2;
      return 1;
    };
    return score(b) - score(a);
  });

  for (const video of sorted.slice(0, 5)) {
    try {
      const checkRes = await fetch(
        `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${video.key}&format=json`
      );
      if (checkRes.ok) {
        return { key: video.key, isEmbeddable: true };
      }
    } catch {
      // Try next backup trailer
    }
  }

  return { key: sorted[0].key, isEmbeddable: false };
}

async function fetchOmdbRatings(imdbId) {
  if (!imdbId || !OMDB_API_KEY) return {};
  try {
    const res = await fetch(`https://www.omdbapi.com/?i=${imdbId}&apikey=${OMDB_API_KEY}`);
    const data = await res.json();
    if (data.Response === 'True') {
      const rt = (data.Ratings || []).find((r) => r.Source === 'Rotten Tomatoes');
      return {
        imdb_rating: data.imdbRating && data.imdbRating !== 'N/A' ? data.imdbRating : null,
        imdb_votes: data.imdbVotes && data.imdbVotes !== 'N/A' ? data.imdbVotes : null,
        rotten_tomatoes: rt ? rt.Value : null,
      };
    }
  } catch {
    // Graceful fallback
  }
  return {};
}

async function fetchTmdbJson(endpoint) {
  const separator = endpoint.includes('?') ? '&' : '?';
  const url = `https://api.themoviedb.org/3${endpoint}${separator}api_key=${TMDB_API_KEY}&include_adult=false`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`TMDB error ${res.status} for ${endpoint}`);
  return res.json();
}

async function processSingleTitle(tmdbId, mediaType, flags) {
  try {
    const detail = await fetchTmdbJson(
      `/${mediaType}/${tmdbId}?append_to_response=credits,videos,watch/providers,external_ids`
    );

    if (!isSafeContent(detail)) return;

    const title = mediaType === 'movie' ? detail.title : detail.name;
    const originalTitle = mediaType === 'movie' ? detail.original_title : detail.original_name;
    const releaseDate = (mediaType === 'movie' ? detail.release_date : detail.first_air_date) || null;
    const releaseYear = releaseDate ? parseInt(releaseDate.slice(0, 4), 10) : null;
    const slug = createUniqueSlug(title, releaseDate, tmdbId);

    let director = null;
    if (mediaType === 'movie') {
      const dir = (detail.credits?.crew || []).find((c) => c.job === 'Director');
      if (dir) director = { id: dir.id, name: dir.name, profile_path: dir.profile_path };
    } else if (detail.created_by?.length > 0) {
      const creator = detail.created_by[0];
      director = { id: creator.id, name: creator.name, profile_path: creator.profile_path };
    }

    const castMembers = (detail.credits?.cast || []).slice(0, 12).map((actor) => ({
      id: actor.id,
      name: actor.name,
      character: actor.character || '',
      profile_path: actor.profile_path,
    }));

    const indiaProviders = detail['watch/providers']?.results?.IN?.flatrate || [];
    const ottProviders = indiaProviders.map((p) => ({
      provider_id: p.provider_id,
      provider_name: p.provider_name,
      logo_path: p.logo_path,
    }));

    const trailer = await resolveBestTrailer(detail.videos?.results || []);

    const imdbId = detail.external_ids?.imdb_id || detail.imdb_id || null;
    const omdbData = await fetchOmdbRatings(imdbId);

    const record = {
      tmdb_id: tmdbId,
      media_type: mediaType,
      imdb_id: imdbId,
      slug,
      title,
      original_title: originalTitle,
      original_language: detail.original_language || 'en',
      overview: detail.overview || '',
      tagline: detail.tagline || '',
      release_date: releaseDate,
      release_year: releaseYear,
      runtime: mediaType === 'movie' ? detail.runtime || null : detail.episode_run_time?.[0] || null,
      seasons_count: mediaType === 'tv' ? detail.number_of_seasons || null : null,
      episodes_count: mediaType === 'tv' ? detail.number_of_episodes || null : null,
      status: detail.status || '',
      poster_path: detail.poster_path || null,
      backdrop_path: detail.backdrop_path || null,
      genres: detail.genres || [],
      director,
      cast_members: castMembers,
      ott_providers: ottProviders,
      trailer_key: trailer.key,
      is_embeddable: trailer.isEmbeddable,
      tmdb_rating: Number((detail.vote_average || 0).toFixed(1)),
      tmdb_votes: detail.vote_count || 0,
      imdb_rating: omdbData.imdb_rating || null,
      imdb_votes: omdbData.imdb_votes || null,
      rotten_tomatoes: omdbData.rotten_tomatoes || null,
      popularity: detail.popularity || 0,
      is_trending: flags.isTrending,
      is_in_theatres: flags.isInTheatres,
      is_upcoming: flags.isUpcoming,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('media_items')
      .upsert(record, { onConflict: 'tmdb_id,media_type' });

    if (error) {
      console.error(`DB Upsert error for ${title}:`, error.message);
    } else {
      console.log(`Synced: ${title} (${releaseYear || 'TBA'}) | Embeddable Trailer: ${trailer.isEmbeddable}`);
    }
  } catch (err) {
    console.error(`Skipped ${mediaType}/${tmdbId}:`, err.message);
  }
}

async function runAutoSync() {
  console.log('Starting 24/7 Automated TMDB + OMDb Sync...');

  await supabase.from('media_items').update({
    is_trending: false,
    is_in_theatres: false,
    is_upcoming: false,
  }).neq('id', 0);

  const queue = new Map();
  const addItems = (items, mediaType, flagKey) => {
    for (const item of items || []) {
      const key = `${mediaType}:${item.id}`;
      const existing = queue.get(key) || {
        tmdbId: item.id,
        mediaType,
        flags: { isTrending: false, isInTheatres: false, isUpcoming: false },
      };
      if (flagKey) existing.flags[flagKey] = true;
      queue.set(key, existing);
    }
  };

  const [
    trendingMovies,
    trendingTv,
    nowPlayingIn,
    upcomingIn,
    indianHits,
  ] = await Promise.all([
    fetchTmdbJson('/trending/movie/day?region=IN'),
    fetchTmdbJson('/trending/tv/day?region=IN'),
    fetchTmdbJson('/movie/now_playing?region=IN&page=1'),
    fetchTmdbJson('/movie/upcoming?region=IN&page=1'),
    fetchTmdbJson('/discover/movie?with_origin_country=IN&sort_by=popularity.desc&page=1'),
  ]);

  addItems(trendingMovies.results, 'movie', 'isTrending');
  addItems(trendingTv.results, 'tv', 'isTrending');
  addItems(nowPlayingIn.results, 'movie', 'isInTheatres');
  addItems(upcomingIn.results, 'movie', 'isUpcoming');
  addItems(indianHits.results, 'movie', null);

  console.log(`Total unique titles queued for sync: ${queue.size}`);

  for (const entry of queue.values()) {
    await processSingleTitle(entry.tmdbId, entry.mediaType, entry.flags);
    await new Promise((r) => setTimeout(r, 250));
  }

  if (REVALIDATE_URL && REVALIDATE_SECRET) {
    try {
      await fetch(`${REVALIDATE_URL}?secret=${REVALIDATE_SECRET}`, { method: 'POST' });
      console.log('Vercel cache & sitemap revalidated.');
    } catch (e) {
      console.error('Revalidation ping failed:', e.message);
    }
  }

  console.log('Auto-Sync completed successfully.');
}

runAutoSync();
