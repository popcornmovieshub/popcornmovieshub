import { cache } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSupabaseServer } from '../../../lib/supabaseServer';
import {
  classifyContentType,
  getHubCatalog,
  getTodayIstIso,
} from '../../../lib/catalogQueries';
import {
  buildTitleFaqs,
  extractTmdbIdFromSlug,
  fetchLiveTmdbEnrichment,
  formatUsd,
  getCertificationInfo,
  getOttWatchUrl,
  parseArray,
  parseGenres,
  resolveImage,
  toGenreSlug,
  toPersonSlug,
} from '../../../lib/titleDetailHelpers';
import HeroBackdropVideo from '../../../components/HeroBackdropVideo';
import WatchlistButtons from '../../../components/WatchlistButtons';
import ReviewSection from '../../../components/ReviewSection';
import SeasonsAccordion from '../../../components/SeasonsAccordion';
import MediaGallery from '../../../components/MediaGallery';
import VideoUpdatesSection from '../../../components/VideoUpdatesSection';

export const revalidate = 86400;

const getMediaItemBySlug = cache(async (slug) => {
  const supabase = getSupabaseServer();
  const { data } = await supabase
    .from('media_items')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();
  return data || null;
});

function StarIcon({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}

function PlayIcon({ className = 'h-3.5 w-3.5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <polygon points="5 3 19 12 5 21 5 3" />
    </svg>
  );
}

function TitleLinkGrid({ title, subtitle, viewAllHref, viewAllLabel = 'Explore all', items }) {
  if (!items || items.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-zinc-400 pl-4 mt-0.5">{subtitle}</p>}
        </div>
        {viewAllHref && (
          <Link
            href={viewAllHref}
            prefetch={false}
            className="text-xs font-extrabold text-amber-400 hover:underline shrink-0"
          >
            {viewAllLabel} &rarr;
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-4 md:grid-cols-5">
        {items.map((rec) => {
          const recPoster = resolveImage(rec.poster_path || rec.poster_url, 'w342');
          const recRating = rec.displayRating || rec.imdb_rating || rec.tmdb_rating;
          const recBadge =
            rec.media_type === 'tv_show'
              ? 'TV Show'
              : rec.media_type === 'series'
              ? 'Web Series'
              : 'Movie';

          return (
            <Link
              key={rec.id || rec.slug}
              href={`/title/${rec.slug}`}
              prefetch={false}
              className="group flex flex-col space-y-2 transition-transform duration-300 hover:-translate-y-1.5"
            >
              <div className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-zinc-900 ring-1 ring-white/10 group-hover:ring-amber-400/75 group-hover:shadow-xl transition-all">
                {recPoster ? (
                  <img
                    src={recPoster}
                    alt={rec.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs text-zinc-500">
                    {rec.title}
                  </div>
                )}
                {Number(recRating || 0) > 0 && (
                  <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-md border border-white/15 bg-black/75 px-2 py-0.5 text-xs font-extrabold text-amber-400 backdrop-blur-md">
                    <StarIcon className="h-3 w-3" />
                    <span>{Number(recRating).toFixed(1)}</span>
                  </span>
                )}
              </div>
              <div className="px-0.5">
                <h3 className="text-xs sm:text-sm font-bold text-zinc-100 group-hover:text-amber-400 line-clamp-1">
                  {rec.title}
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  {rec.release_year || ''} &bull; {recBadge}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const item = await getMediaItemBySlug(slug);
  if (!item) return { title: 'Title Not Found' };

  const year = item.release_year ? ` (${item.release_year})` : '';
  const rating = item.imdb_rating || item.tmdb_rating;
  const canonicalUrl = `https://popcornmovieshub.vercel.app/title/${slug}`;
  const ogImg = resolveImage(
    item.backdrop_path || item.poster_path,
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
  const item = await getMediaItemBySlug(slug);

  if (!item) notFound();

  const contentType = classifyContentType(item);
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

  const [liveTmdb, cachedCatalog] = await Promise.all([
    fetchLiveTmdbEnrichment(item, slug, isEpisodic),
    getHubCatalog(),
  ]);

  const resolvedTmdbId =
    item.tmdb_id || liveTmdb?._resolvedTmdbId || extractTmdbIdFromSlug(slug, item.release_year);
  const genres = parseGenres(item.genres);
  const rawRating = item.imdb_rating || item.tmdb_rating;
  const rating = !isUpcoming && Number(rawRating || 0) > 0 ? Number(rawRating) : null;
  const ratingPct = rating ? Math.min(100, Math.round(rating * 10)) : 82;

  const posterSrc = resolveImage(item.poster_path, 'w500');
  const backdropSrc = resolveImage(
    item.backdrop_path || liveTmdb?.backdrop_path || item.poster_path,
    'w1280'
  );

  const primaryCast = parseArray(item.cast_data);
  const secondaryCast = parseArray(item.cast_members);
  const storedCast = primaryCast.length > 0 ? primaryCast : secondaryCast;
  const castList =
    storedCast.length > 0
      ? storedCast
      : (liveTmdb?.credits?.cast || []).slice(0, 14).map((c) => ({
          id: c.id,
          name: c.name,
          character: c.character,
          profile_path: c.profile_path,
        }));

  const storedCrew = parseArray(item.crew_data);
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

  const storedVideos = parseArray(item.videos_data);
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

  const storedImages = parseArray(item.images_data);
  const backdropPhotos =
    storedImages.length > 0
      ? storedImages
      : (liveTmdb?.images?.backdrops || []).slice(0, 24).map((img) => img.file_path);

  const posterPhotos = (liveTmdb?.images?.posters || []).slice(0,
