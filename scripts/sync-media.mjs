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

async function processSingleTitle(tmdbId, mediaType, flags, existingItem) {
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

    // Save OMDb daily quota: reuse existing IMDb rating if already synced earlier
    let omdbData = {};
    if (existingItem && existingItem.imdb_rating) {
      omdbData = {
        imdb_rating: existingItem.imdb_rating,
        imdb_votes: existingItem.imdb_votes,
        rotten_tomatoes: existingItem.rotten_tomatoes,
      };
    } else {
      omdbData = await fetchOmdbRatings(imdbId);
    }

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
      const tag = existingItem ? 'Updated' : 'NEW';
      console.log(`[${tag}] ${title} (${releaseYear || 'TBA'}) | Trailer: ${trailer.isEmbeddable}`);
    }
  } catch (err) {
    console.error(`Skipped ${mediaType}/${tmdbId}:`, err.message);
  }
}

async function runAutoSync() {
  console.log('Starting 24/7 Automated TMDB + OMDb Sync (Daily Rotation Mode)...');

  // Load existing items to prioritize brand-new titles and save OMDb API quota
  const { data: existingRows } = await supabase
    .from('media_items')
    .select('tmdb_id, media_type, imdb_rating, imdb_votes, rotten_tomatoes');

  const existingMap = new Map();
  for (const row of existingRows || []) {
    existingMap.set(`${row.media_type}:${row.tmdb_id}`, row);
  }
  console.log(`Existing catalog size in DB: ${existingMap.size} titles`);

  await supabase.from('media_items').update({
    is_trending: false,
    is_in_theatres: false,
    is_upcoming: false,
  }).neq('id', 0);

  // Rotate pages automatically every 6-hour window so every run discovers fresh pages
  const slot = Math.floor(Date.now() / (6 * 3600 * 1000));
  const pageMain = (slot % 50) + 1;
  const pageSecondary = ((slot + 15) % 50) + 1;
  const pageIndia = (slot % 35) + 1;
  const pageTv = (slot % 30) + 1;

  console.log(`Rotation pages for this run -> Main:${pageMain}, Secondary:${pageSecondary}, India:${pageIndia}, TV:${pageTv}`);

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

  const endpoints = [
    { url: '/trending/movie/day?region=IN', type: 'movie', flag: 'isTrending' },
    { url: '/trending/tv/day?region=IN', type: 'tv', flag: 'isTrending' },
    { url: '/movie/now_playing?region=IN&page=1', type: 'movie', flag: 'isInTheatres' },
    { url: '/movie/upcoming?region=IN&page=1', type: 'movie', flag: 'isUpcoming' },
    { url: `/discover/movie?with_origin_country=IN&sort_by=popularity.desc&page=${pageIndia}`, type: 'movie', flag: null },
    { url: `/discover/movie?with_origin_country=IN&sort_by=primary_release_date.desc&vote_count.gte=5&page=${pageIndia}`, type: 'movie', flag: null },
    { url: `/discover/tv?with_origin_country=IN&sort_by=popularity.desc&page=${pageTv}`, type: 'tv', flag: null },
    { url: `/discover/movie?sort_by=popularity.desc&vote_count.gte=20&page=${pageMain}`, type: 'movie', flag: null },
    { url: `/discover/movie?sort_by=popularity.desc&vote_count.gte=20&page=${pageSecondary}`, type: 'movie', flag: null },
    { url: `/discover/tv?sort_by=popularity.desc&vote_count.gte=20&page=${pageTv}`, type: 'tv', flag: null },
    { url: `/discover/movie?primary_release_year=2026&sort_by=popularity.desc&page=${(slot % 20) + 1}`, type: 'movie', flag: null },
    { url: `/discover/movie?primary_release_year=2025&sort_by=popularity.desc&page=${(slot % 25) + 1}`, type: 'movie', flag: null },
  ];

  const results = await Promise.allSettled(
    endpoints.map(async (ep) => {
      const data = await fetchTmdbJson(ep.url);
      return { results: data.results || [], type: ep.type, flag: ep.flag };
    })
  );

  for (const res of results) {
    if (res.status === 'fulfilled') {
      addItems(res.value.results, res.value.type, res.value.flag);
    }
  }

  // Prioritize homepage flag titles + brand-new unseen titles (cap at 180 per run to stay fast & within free limits)
  const allEntries = Array.from(queue.values());
  const priorityEntries = allEntries.filter(
    (e) => e.flags.isTrending || e.flags.isInTheatres || e.flags.isUpcoming || !existingMap.has(`${e.mediaType}:${e.tmdbId}`)
  );

  const batch = priorityEntries.slice(0, 180);
  console.log(`Queued ${allEntries.length} candidates -> Syncing ${batch.length} priority/new titles...`);

  for (const entry of batch) {
    const existingItem = existingMap.get(`${entry.mediaType}:${entry.tmdbId}`) || null;
    await processSingleTitle(entry.tmdbId, entry.mediaType, entry.flags, existingItem);
    await new Promise((r) => setTimeout(r, 200));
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
