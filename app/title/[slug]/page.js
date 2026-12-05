import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSupabaseServer } from '../../../lib/supabaseServer';
import { classifyContentType, getTodayIstIso } from '../../../lib/catalogQueries';
import HeroBackdropVideo from '../../../components/HeroBackdropVideo';
import WatchlistButtons from '../../../components/WatchlistButtons';
import ReviewSection from '../../../components/ReviewSection';
import SeasonsAccordion from '../../../components/SeasonsAccordion';
import MediaGallery from '../../../components/MediaGallery';
import VideoUpdatesSection from '../../../components/VideoUpdatesSection';

function resolveImage(raw, size = 'w500') {
  if (!raw) return null;
  if (raw.startsWith('http')) return raw;
  return `https://image.tmdb.org/t/p/${size}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
}

function toGenreSlug(name) {
  const lower = String(name || '').toLowerCase().trim();
  if (lower === 'science fiction' || lower === 'sci-fi & fantasy') return 'sci-fi';
  if (lower === 'crime & mystery' || lower === 'mystery') return 'crime';
  return lower.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function parseArray(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function formatUsd(amount) {
  const num = Number(amount || 0);
  if (!num || num <= 0) return null;
  if (num >= 1_000_000_000) return `$${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `$${(num / 1_000_000).toFixed(1)}M`;
  return `$${num.toLocaleString('en-US')}`;
}

function parseGenres(raw) {
  if (Array.isArray(raw)) {
    return raw.map((g) => (typeof g === 'string' ? g : g?.name)).filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

function extractTmdbIdFromSlug(slug, releaseYear) {
  const match = String(slug || '').match(/-(\d+)$/);
  if (!match) return null;
  const num = Number(match[1]);
  if (releaseYear && num === Number(releaseYear)) return null;
  if (num >= 1950 && num <= 2035) return null;
  return num;
}

function getOttWatchUrl(providerName, title, fallbackLink) {
  const p = String(providerName || '').toLowerCase();
  const q = encodeURIComponent(title || '');
  if (p.includes('netflix')) return `https://www.netflix.com/search?q=${q}`;
  if (p.includes('amazon') || p.includes('prime')) {
    return `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${q}`;
  }
  if (p.includes('hotstar')) return `https://www.hotstar.com/in/explore?search_query=${q}`;
  if (p.includes('sony')) return `https://www.sonyliv.com/search/${q}`;
  if (p.includes('zee')) return `https://www.zee5.com/search?q=${q}`;
  if (p.includes('apple')) return `https://tv.apple.com/in/search?term=${q}`;
  if (p.includes('jio')) return `https://www.jiocinema.com/search/${q}`;
  if (fallbackLink) return fallbackLink;
  return `https://www.google.com/search?q=${encodeURIComponent(`${title} watch online${providerName}`)}`;
}

function getCertificationInfo(liveTmdb, isEpisodic, genres) {
  let cert = '';
  if (isEpisodic) {
    const list = liveTmdb?.content_ratings?.results || [];
    cert =
      list.find((r) => r.iso_3166_1 === 'IN')?.rating ||
      list.find((r) => r.iso_3166_1 === 'US')?.rating ||
      '';
  } else {
    const list = liveTmdb?.release_dates?.results || [];
    const inBlock = list.find((r) => r.iso_3166_1 === 'IN')?.release_dates || [];
    const usBlock = list.find((r) => r.iso_3166_1 === 'US')?.release_dates || [];
    cert =
      inBlock.find((d) => d.certification)?.certification ||
      usBlock.find((d) => d.certification)?.certification ||
      '';
  }

  const upper = cert.toUpperCase();
  const gLower = genres.join(' ').toLowerCase();

  if (['A', 'R', 'NC-17', 'TV-MA', '18'].includes(upper)) {
    return {
      badge: cert || '18+ / A',
      label: 'Adults Only (Mature Themes)',
      tone: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
    };
  }
  if (
    ['U', 'G', 'PG', 'TV-G', 'TV-PG', 'TV-Y', 'TV-Y7'].includes(upper) ||
    gLower.includes('family') ||
    gLower.includes('animation')
  ) {
    return {
      badge: cert || 'U / Family',
      label: 'Family-Friendly Viewing',
      tone: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
    };
  }
  return {
    badge: cert || 'U/A 13+',
    label: 'Parental Guidance Recommended for Kids',
    tone: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  };
}

async function fetchLiveTmdbEnrichment(item, slug, isEpisodic) {
  const apiKey = process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY;
  if (!apiKey) return null;

  const type = isEpisodic ? 'tv' : 'movie';
  let resolvedId = item.tmdb_id || extractTmdbIdFromSlug(slug, item.release_year);

  try {
    let details = null;

    if (resolvedId) {
      const res = await fetch(
        `https://api.themoviedb.org/3/${type}/${resolvedId}?api_key=${apiKey}&append_to_response=credits,videos,images,watch/providers,release_dates,content_ratings&include_image_language=en,hi,ta,te,ml,kn,null`,
        { next: { revalidate: 86400 } }
      );
      if (res.ok) details = await res.json();
      else resolvedId = null;
    }

    if (!details && item.title) {
      const yearParam = item.release_year
        ? type === 'tv'
          ? `&first_air_date_year=${item.release_year}`
          : `&year=${item.release_year}`
        : '';
      const searchRes = await fetch(
        `https://api.themoviedb.org/3/search/${type}?api_key=${apiKey}&query=${encodeURIComponent(item.title)}${yearParam}`,
        { next: { revalidate: 86400 } }
      );
      if (searchRes.ok) {
        const searchJson = await searchRes.json();
        const foundId = searchJson.results?.[0]?.id || null;
        if (foundId) {
          resolvedId = foundId;
          const detailRes = await fetch(
            `https://api.themoviedb.org/3/${type}/${resolvedId}?api_key=${apiKey}&append_to_response=credits,videos,images,watch/providers,release_dates,content_ratings&include_image_language=en,hi,ta,te,ml,kn,null`,
            { next: { revalidate: 86400 } }
          );
          if (detailRes.ok) details = await detailRes.json();
        }
      }
    }

    if (!details) return null;

    let firstSeasonNumber = null;
    let firstSeasonEpisodes = [];
    if (type === 'tv') {
      const validSeasons = (details.seasons || []).filter((s) => s.season_number > 0);
      firstSeasonNumber = validSeasons[0]?.season_number || 1;
      const epRes = await fetch(
        `https://api.themoviedb.org/3/tv/${resolvedId}/season/${firstSeasonNumber}?api_key=${apiKey}`,
        { next: { revalidate: 86400 } }
      );
      if (epRes.ok) {
        const epJson = await epRes.json();
        firstSeasonEpisodes = (epJson.episodes || []).map((ep) => ({
          id: ep.id,
          episode_number: ep.episode_number,
          name: ep.name || `Episode ${ep.episode_number}`,
          overview: ep.overview || '',
          air_date: ep.air_date || '',
          runtime: ep.runtime || null,
          still_path: ep.still_path || null,
          vote_average: ep.vote_average || 0,
        }));
      }
    }

    let collectionParts = [];
    if (type === 'movie' && details.belongs_to_collection?.id) {
      const colRes = await fetch(
        `https://api.themoviedb.org/3/collection/${details.belongs_to_collection.id}?api_key=${apiKey}`,
        { next: { revalidate: 86400 } }
      );
      if (colRes.ok) {
        const colJson = await colRes.json();
        collectionParts = (colJson.parts || []).sort((a, b) =>
          String(a.release_date || '9999').localeCompare(String(b.release_date || '9999'))
        );
      }
    }

    return {
      ...details,
      _resolvedTmdbId: resolvedId,
      _firstSeasonNumber: firstSeasonNumber,
      _firstSeasonEpisodes: firstSeasonEpisodes,
      _collectionParts: collectionParts,
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const supabase = getSupabaseServer();
  const { data: item } = await supabase
    .from('media_items')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();

  if (!item) return { title: 'Title Not Found' };

  const year = item.release_year ? ` (${item.release_year})` : '';
  const rating = item.imdb_rating || item.tmdb_rating;
  const canonicalUrl = `https://popcornmovieshub.vercel.app/title/${slug}`;
  const ogImg = resolveImage(
    item.backdrop_url || item.backdrop_path || item.poster_url || item.poster_path,
    'w1280'
  );

  return {
    title: `${item.title}${year} — Rating, Trailer, Box Office, Cast & Where to Watch`,
    description:
      item.overview?.slice(0, 160) ||
      `Watch official trailer, check ${rating ? `${rating}/10` : 'verified'} rating, box office collection, cast, and OTT streaming details for ${item.title}.`,
    alternates: { canonical: canonicalUrl },
    robots: { index: true, follow: true },
    openGraph: {
      title: `${item.title}${year} | PopcornMoviesHub`,
      description: item.overview?.slice(0, 160) || '',
      images: ogImg ? [ogImg] : [],
    },
  };
}

export default async function TitleDetailPage({ params }) {
  const { slug } = await params;
  const supabase = getSupabaseServer();

  const { data: item } = await supabase
    .from('media_items')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();

  if (!item) notFound();

  const contentType = classifyContentType(item); // 'movie' | 'series' | 'tv_show'
  const isEpisodic = contentType === 'series' || contentType === 'tv_show';
  const typeBadge =
    contentType === 'tv_show' ? 'TV Show' : contentType === 'series' ? 'Web Series' : 'Movie';
  const categoryHref =
    contentType === 'tv_show'
      ? '/tv-shows'
      : contentType === 'series'
      ? '/browse?type=series'
      : '/browse?type=movie';
  const categoryLabel =
    contentType === 'tv_show' ? 'TV Shows' : contentType === 'series' ? 'Web Series' : 'Movies';

  const todayIst = getTodayIstIso();
  const currentYear = Number(todayIst.slice(0, 4));
  const rawDate = item.release_date || item.first_air_date || '';
  const releaseDateStr = rawDate ? String(rawDate).slice(0, 10) : '';
  const releaseYearNum =
    Number(item.release_year || item.year) ||
    (releaseDateStr ? Number(releaseDateStr.slice(0, 4)) : null);
  const statusLower = String(item.status || '').toLowerCase().trim();
  const isPastYear = Boolean(releaseYearNum && releaseYearNum < currentYear);
  const isUpcoming =
    Boolean(releaseDateStr && releaseDateStr > todayIst) ||
    (!isPastYear &&
      (!releaseDateStr || releaseDateStr > todayIst) &&
      ['rumored', 'planned', 'in production', 'post production'].includes(statusLower)) ||
    (!releaseDateStr && Boolean(releaseYearNum && releaseYearNum > currentYear));

  const [liveTmdb, { data: similarPool }] = await Promise.all([
    fetchLiveTmdbEnrichment(item, slug, isEpisodic),
    supabase.from('media_items').select('*').neq('id', item.id).limit(120),
  ]);

  const resolvedTmdbId =
    item.tmdb_id || liveTmdb?._resolvedTmdbId || extractTmdbIdFromSlug(slug, item.release_year);
  const genres = parseGenres(item.genres);
  const rawRating = item.imdb_rating || item.tmdb_rating;
  const rating = !isUpcoming && Number(rawRating || 0) > 0 ? Number(rawRating) : null;
  const ratingPct = rating ? Math.min(100, Math.round(rating * 10)) : 82;

  const posterSrc = resolveImage(item.poster_url || item.poster_path, 'w500');
  const backdropSrc = resolveImage(
    item.backdrop_url || item.backdrop_path || liveTmdb?.backdrop_path || item.poster_url || item.poster_path,
    'w1280'
  );

  const storedCast = parseArray(item.cast_data || item.cast);
  const castList =
    storedCast.length > 0
      ? storedCast
      : (liveTmdb?.credits?.cast || []).slice(0, 14).map((c) => ({
          id: c.id,
          name: c.name,
          character: c.character,
          profile_path: c.profile_path,
        }));

  const storedCrew = parseArray(item.crew_data || item.crew);
  const crewList =
    storedCrew.length > 0
      ? storedCrew
      : (liveTmdb?.credits?.crew || [])
          .filter((c) =>
            ['Director', 'Creator', 'Writer', 'Producer', 'Original Music Composer'].includes(c.job)
          )
          .slice(0, 7)
          .map((c) => ({
            id: c.id,
            name: c.name,
            job: c.job,
            profile_path: c.profile_path,
          }));

  const storedVideos = parseArray(item.videos_data || item.videos);
  const videosList =
    storedVideos.length > 0
      ? storedVideos
      : (liveTmdb?.videos?.results || [])
          .filter((v) => v.site === 'YouTube')
          .slice(0, 16)
          .map((v) => ({
            key: v.key,
            name: v.name,
            type: v.type,
          }));

  const mainTrailerKey =
    item.trailer_key ||
    videosList.find((v) => v.type === 'Trailer')?.key ||
    videosList[0]?.key ||
    null;

  const storedImages = parseArray(item.images_data || item.images);
  const backdropPhotos =
    storedImages.length > 0
      ? storedImages
      : (liveTmdb?.images?.backdrops || []).slice(0, 24).map((img) => img.file_path);

  const posterPhotos = (liveTmdb?.images?.posters || []).slice(0, 12).map((img) => img.file_path);

  const tmdbWatchLink = liveTmdb?.['watch/providers']?.results?.IN?.link || null;
  const storedOtt = parseArray(item.ott_providers);
  const rawOtt =
    storedOtt.length > 0
      ? storedOtt
      : [
          ...(liveTmdb?.['watch/providers']?.results?.IN?.flatrate || []),
          ...(liveTmdb?.['watch/providers']?.results?.IN?.rent || []),
        ].map((p) => ({
          name: p.provider_name,
          logo: p.logo_path,
        }));

  const seenProviders = new Set();
  const ottList = [];
  for (const p of rawOtt) {
    if (!p?.name || seenProviders.has(p.name)) continue;
    seenProviders.add(p.name);
    ottList.push({
      name: p.name,
      logo: p.logo,
      url: getOttWatchUrl(p.name, item.title, tmdbWatchLink),
    });
  }

  const storedSeasons = parseArray(item.seasons_data || item.seasons);
  const seasonsList =
    storedSeasons.length > 0
      ? storedSeasons
      : (liveTmdb?.seasons || []).filter((s) => s.season_number > 0);

  const seasonsCount = item.seasons_count || liveTmdb?.number_
