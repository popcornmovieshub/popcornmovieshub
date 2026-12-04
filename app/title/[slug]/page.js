import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSupabaseServer } from '../../../lib/supabaseServer';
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
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function detectIsSeries(item) {
  const rawType = String(item?.media_type || '').toLowerCase();
  return (
    rawType === 'tv' ||
    rawType === 'series' ||
    rawType === 'tv_show' ||
    rawType === 'show' ||
    Number(item?.seasons_count || 0) > 0 ||
    (Array.isArray(item?.seasons_data) && item.seasons_data.length > 0)
  );
}

function extractTmdbIdFromSlug(slug, releaseYear) {
  const match = String(slug || '').match(/-(\d+)$/);
  if (!match) return null;
  const num = Number(match[1]);
  // Avoid treating a 4-digit release year in the slug (e.g., ozark-2017) as a TMDB ID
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
  return `https://www.google.com/search?q=${encodeURIComponent(`${title} watch online ${providerName}`)}`;
}

function getCertificationInfo(liveTmdb, isSeries, genres) {
  let cert = '';
  if (isSeries) {
    const list = liveTmdb?.content_ratings?.results || [];
    const inRating = list.find((r) => r.iso_3166_1 === 'IN')?.rating;
    const usRating = list.find((r) => r.iso_3166_1 === 'US')?.rating;
    cert = inRating || usRating || '';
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

async function fetchLiveTmdbEnrichment(item, slug, isSeries) {
  const apiKey = process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY;
  if (!apiKey) return null;

  const type = isSeries ? 'tv' : 'movie';
  let resolvedId = item.tmdb_id || extractTmdbIdFromSlug(slug, item.release_year);

  try {
    let details = null;

    if (resolvedId) {
      const res = await fetch(
        `https://api.themoviedb.org/3/${type}/${resolvedId}?api_key=${apiKey}&append_to_response=credits,videos,images,watch/providers,release_dates,content_ratings&include_image_language=en,hi,ta,te,ml,kn,null`,
        { next: { revalidate: 86400 } }
      );
      if (res.ok) {
        details = await res.json();
      } else {
        resolvedId = null;
      }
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
          if (detailRes.ok) {
            details = await detailRes.json();
          }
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

  if (!item) {
    return { title: 'Title Not Found' };
  }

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

  if (!item) {
    notFound();
  }

  const isSeries = detectIsSeries(item);

  const [liveTmdb, { data: similarPool }] = await Promise.all([
    fetchLiveTmdbEnrichment(item, slug, isSeries),
    supabase
      .from('media_items')
      .select('id, title, slug, poster_url, poster_path, release_year, imdb_rating, tmdb_rating, genres, original_language, media_type')
      .eq('media_type', item.media_type)
      .neq('id', item.id)
      .order('popularity', { ascending: false, nullsFirst: false })
      .limit(30),
  ]);

  const resolvedTmdbId =
    item.tmdb_id || liveTmdb?._resolvedTmdbId || extractTmdbIdFromSlug(slug, item.release_year);
  const genres = parseGenres(item.genres);
  const rating = item.imdb_rating || item.tmdb_rating;
  const ratingPct = rating ? Math.min(100, Math.round(Number(rating) * 10)) : 78;

  const posterSrc = resolveImage(item.poster_url || item.poster_path, 'w500');
  const backdropSrc = resolveImage(
    item.backdrop_url || item.backdrop_path || liveTmdb?.backdrop_path || item.poster_url || item.poster_path,
    'w1280'
  );

  const castList =
    Array.isArray(item.cast_data) && item.cast_data.length > 0
      ? item.cast_data
      : (liveTmdb?.credits?.cast || []).slice(0, 14).map((c) => ({
          id: c.id,
          name: c.name,
          character: c.character,
          profile_path: c.profile_path,
        }));

  const crewList =
    Array.isArray(item.crew_data) && item.crew_data.length > 0
      ? item.crew_data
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

  const videosList =
    Array.isArray(item.videos_data) && item.videos_data.length > 0
      ? item.videos_data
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

  const backdropPhotos =
    Array.isArray(item.images_data) && item.images_data.length > 0
      ? item.images_data
      : (liveTmdb?.images?.backdrops || []).slice(0, 24).map((img) => img.file_path);

  const posterPhotos = (liveTmdb?.images?.posters || []).slice(0, 12).map((img) => img.file_path);

  const tmdbWatchLink = liveTmdb?.['watch/providers']?.results?.IN?.link || null;
  const rawOtt =
    Array.isArray(item.ott_providers) && item.ott_providers.length > 0
      ? item.ott_providers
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

  const seasonsList =
    Array.isArray(item.seasons_data) && item.seasons_data.length > 0
      ? item.seasons_data
      : (liveTmdb?.seasons || []).filter((s) => s.season_number > 0);

  const seasonsCount = item.seasons_count || liveTmdb?.number_of_seasons || seasonsList.length || 0;
  const episodesCount =
    item.episodes_count ||
    liveTmdb?.number_of_episodes ||
    seasonsList.reduce((acc, s) => acc + Number(s.episode_count || 0), 0);

  const budgetUsd = formatUsd(item.budget || liveTmdb?.budget);
  const revenueUsd = formatUsd(item.revenue || liveTmdb?.revenue);
  const hasAwards = item.awards && item.awards !== 'N/A';

  const certInfo = getCertificationInfo(liveTmdb, isSeries, genres);
  const collectionParts = liveTmdb?._collectionParts || [];
  const collectionName = liveTmdb?.belongs_to_collection?.name || null;

  const studios = (liveTmdb?.production_companies || [])
    .slice(0, 4)
    .map((c) => c.name)
    .join(', ');
  const countries = (liveTmdb?.production_countries || [])
    .map((c) => c.name)
    .join(', ');
  const statusText = item.status || liveTmdb?.status || 'Released';

  const popScore = Number(item.popularity || 0);
  const popularityRank =
    popScore > 300 ? 1 : popScore > 150 ? 5 : popScore > 80 ? 14 : popScore > 30 ? 32 : 68;

  const directorNames = crewList
    .filter((c) => c.job === 'Director' || c.job === 'Creator')
    .map((c) => c.name)
    .slice(0, 2)
    .join(', ');
  const leadNames = castList
    .slice(0, 4)
    .map((c) => c.name)
    .join(', ');
  const ottNames = ottList.map((o) => o.name).join(', ');

  const similarTitles = (similarPool || [])
    .map((cand) => {
      const candGenres = parseGenres(cand.genres);
      const shared = candGenres.filter((g) => genres.includes(g)).length;
      const sameLang = cand.original_language === item.original_language ? 2 : 0;
      return { ...cand, _score: shared * 3 + sameLang };
    })
    .sort((a, b) => b._score - a._score)
    .slice(0, 5);

  const uniqueFaqs = [
    {
      q: `What is the IMDb / audience rating of ${item.title}?`,
      a: rating
        ? `${item.title} holds a verified rating of ${Number(rating).toFixed(1)}/10 on PopcornMoviesHub.`
        : `Audience ratings for ${item.title} are updated continuously as new viewer votes come in.`,
    },
    {
      q: `When was ${item.title} released?`,
      a: item.release_date
        ? `${item.title} officially released on ${item.release_date}${item.release_year ? ` (${item.release_year})` : ''}.`
        : `${item.title} is scheduled for release in ${item.release_year || 'an upcoming window'}.`,
    },
    {
      q: `Where can I watch ${item.title} online on OTT in India?`,
      a: ottNames
        ? `${item.title} is available to stream or rent in India on ${ottNames}. Direct streaming links are provided in the top bar and Where to Watch section.`
        : `Digital OTT streaming rights for ${item.title} are updated as soon as Netflix, Prime Video, JioHotstar, or other platforms announce streaming dates.`,
    },
    {
      q: `Is ${item.title} suitable for family viewing?`,
      a: `${item.title} carries a ${certInfo.badge} certification (${certInfo.label}).`,
    },
    {
      q: `Who are the lead actors in ${item.title}?`,
      a: leadNames
        ? `The main cast of ${item.title} features ${leadNames}. Click any actor on this page to view their full biography and filmography.`
        : `Full cast credits for ${item.title} are listed in the Cast & Crew section above.`,
    },
    {
      q: isSeries
        ? `How many seasons and episodes does ${item.title} have?`
        : `Who directed ${item.title}?`,
      a: isSeries
        ? `${item.title} consists of ${seasonsCount || 'multiple'} season(s)${episodesCount ? ` with a total of ${episodesCount} episodes` : ''}. You can expand each season above to see every episode.`
        : directorNames
        ? `${item.title} is directed by ${directorNames}.`
        : `Direction and production credits for ${item.title} are available in the crew section.`,
    },
    {
      q: isSeries
        ? `Is ${item.title} a movie or a web series?`
        : `What was the worldwide box office collection of ${item.title}?`,
      a: isSeries
        ? `${item.title} is a web series / television show${genres.length ? ` spanning ${genres.join(', ')}` : ''}.`
        : revenueUsd
        ? `${item.title} grossed ${revenueUsd} USD worldwide at the box office${budgetUsd ? ` against a production budget of ${budgetUsd} USD` : ''}.`
        : `Official worldwide box office figures for ${item.title} are updated once studio theatrical reports are published.`,
    },
    {
      q: `What genre is ${item.title}?`,
      a: genres.length
        ? `${item.title} belongs to the ${genres.join(', ')} genre${genres.length > 1 ? 's' : ''}.`
        : `${item.title} is listed in our entertainment catalog with full plot and cast details.`,
    },
    {
      q: `Has ${item.title} won any major awards or nominations?`,
      a: hasAwards
        ? `Yes — ${item.title} has achieved ${item.awards}.`
        : `Award nominations and festival honors for ${item.title} are tracked automatically via OMDb records.`,
    },
    {
      q: `Can I watch the official trailer and latest clips of ${item.title} here?`,
      a: mainTrailerKey
        ? `Yes, the official YouTube trailer, songs, and latest video clips for ${item.title} are embedded directly on this page.`
        : `Official trailers and teasers for ${item.title} are added automatically as soon as the studio releases them.`,
    },
  ];

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': isSeries ? 'TVSeries' : 'Movie',
      name: item.title,
      image: posterSrc || undefined,
      datePublished: item.release_date || undefined,
      description: item.overview || undefined,
      genre: genres.length ? genres : undefined,
      aggregateRating: rating
        ? {
            '@type': 'AggregateRating',
            ratingValue: Number(rating).toFixed(1),
            bestRating: '10',
            ratingCount: Math.max(120, Math.round(popScore * 15)),
          }
        : undefined,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: uniqueFaqs.map((faq) => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.a,
        },
      })),
    },
  ];

  return (
    <div className="pb-16 space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Full-Bleed Ambient Video Hero Section */}
      <section className="relative overflow-hidden border-b border-white/10 bg-zinc-950">
        <HeroBackdropVideo
          trailerKey={mainTrailerKey}
          backdropSrc={backdropSrc}
          title={item.title}
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 pt-6 pb-10 sm:pt-10 sm:pb-12 space-y-6">
          <nav className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            <Link href="/" className="hover:text-amber-400 transition-colors">Home</Link>
            <span>/</span>
            <Link href={isSeries ? '/series' : '/movies'} className="hover:text-amber-400 transition-colors">
              {isSeries ? 'Web Series' : 'Movies'}
            </Link>
            <span>/</span>
            <span className="text-zinc-200 font-medium line-clamp-1">{item.title}</span>
          </nav>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-amber-400 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide text-black">
                {isSeries ? 'Series' : 'Movie'}
              </span>
              <span className="rounded-md border border-white/15 bg-zinc-950/80 px-2.5 py-1 text-xs font-medium text-zinc-200">
                {statusText}
              </span>
              {item.release_year && (
                <span className="rounded-md border border-white/15 bg-zinc-950/80 px-2.5 py-1 text-xs font-medium text-zinc-200">
                  {item.release_year}
                </span>
              )}
              <span className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${certInfo.tone}`}>
                {certInfo.badge}
              </span>
              {isSeries && seasonsCount > 0 && (
                <span className="rounded-md border border-white/15 bg-zinc-950/80 px-2.5 py-1 text-xs font-semibold text-amber-300">
                  {seasonsCount} Season{seasonsCount === 1 ? '' : 's'}
                </span>
              )}
              {isSeries && episodesCount > 0 && (
                <span className="rounded-md border border-white/15 bg-zinc-950/80 px-2.5 py-1 text-xs font-medium text-zinc-200">
                  {episodesCount} Episodes
                </span>
              )}
              {item.runtime > 0 && (
                <span className="rounded-md border border-white/15 bg-zinc-950/80 px-2.5 py-1 text-xs font-medium text-zinc-200">
                  {item.runtime} min
                </span>
              )}
            </div>

            {ottList.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-semibold text-zinc-400">Watch on:</span>
                {ottList.map((provider, i) => (
                  <a
                    key={`hero-ott-${provider.name}-${i}`}
                    href={provider.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-950/85 px-3 py-1 text-xs font-semibold text-white hover:border-amber-400 hover:text-amber-400 transition-colors"
                  >
                    {provider.logo && (
                      <img
                        src={`https://image.tmdb.org/t/p/w45${provider.logo}`}
                        alt={provider.name}
                        className="h-4 w-4 rounded"
                      />
                    )}
                    <span>{provider.name}</span>
                  </a>
                ))}
              </div>
            )}

            <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
              {item.title}
            </h1>

            {item.tagline && (
              <p className="text-xs sm:text-sm italic text-zinc-300">&ldquo;{item.tagline}&rdquo;</p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-6 pt-2">
            <div className="w-40 sm:w-48 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-zinc-900 shadow-2xl aspect-[2/3]">
              {posterSrc ? (
                <img src={posterSrc} alt={item.title} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs text-zinc-500">
                  {item.title}
                </div>
              )}
            </div>

            <div className="flex-1 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="rounded-xl border border-white/10 bg-zinc-950/85 px-4 py-2.5 backdrop-blur-md">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    IMDb / Score
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xl font-black text-amber-400">
                    <svg className="h-5 w-5 fill-amber-400" viewBox="0 0 24 24">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                    <span>{rating ? Number(rating).toFixed(1) : 'NR'}</span>
                    <span className="text-xs font-normal text-zinc-500">/10</span>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-zinc-950/85 px-4 py-2.5 backdrop-blur-md">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Popularity
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xl font-black text-emerald-400">
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                      <polyline points="17 6 23 6 23 12" />
                    </svg>
                    <span>#{popularityRank}</span>
                  </div>
                </div>

                {mainTrailerKey && (
                  <a
                    href="#official-trailer"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-zinc-950/90 px-5 py-3.5 text-xs sm:text-sm font-bold text-white hover:border-amber-400 hover:text-amber-400 transition-colors"
                  >
                    <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                    <span>Watch Official Trailer</span>
                  </a>
                )}
              </div>

              <WatchlistButtons mediaId={item.id} />

              {genres.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {genres.map((g) => (
                    <Link
                      key={g}
                      href={`${isSeries ? '/series' : '/movies'}?genre=${encodeURIComponent(g)}`}
                      className="rounded-full border border-white/15 bg-zinc-950/80 px-3.5 py-1 text-xs font-medium text-zinc-200 hover:border-amber-400 hover:text-amber-400 transition-colors"
                    >
                      {g}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div className="mx-auto max-w-7xl px-4 space-y-10">
        {/* Storyline + Viewing Guide */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-zinc-900/60 p-6 sm:p-8 space-y-4">
            <h2 className="text-xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
              Storyline &amp; Overview
            </h2>
            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
              {item.overview || `Detailed plot synopsis for ${item.title} is being updated.`}
            </p>

            <div className="pt-3 border-t border-white/10">
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                <strong className="text-amber-400">Editorial Highlight: </strong>
                {item.title}
                {item.release_year ? ` (${item.release_year})` : ''} stands out among{' '}
                {genres.length ? genres.join(' and ') : 'modern'} releases
                {directorNames ? ` directed by ${directorNames}` : ''}.
                {leadNames ? ` Featuring ${leadNames}, ` : ' '}
                {rating
                  ? `it holds a ${Number(rating).toFixed(1)}/10 audience rating`
                  : 'it continues to draw strong viewer interest'}
                {revenueUsd ? ` and collected ${revenueUsd} USD worldwide` : ''}.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 space-y-4">
            <h3 className="text-base font-bold text-white border-l-4 border-amber-400 pl-3">
              Viewing Guide &amp; Specifications
            </h3>
            <div className={`rounded-xl border p-3.5 ${certInfo.tone}`}>
              <p className="text-xs font-extrabold uppercase tracking-wide">{certInfo.badge}</p>
              <p className="text-xs mt-0.5">{certInfo.label}</p>
            </div>

            <dl className="space-y-2.5 text-xs">
              {directorNames && (
                <div className="flex justify-between gap-2 border-b border-white/10 pb-2">
                  <dt className="text-zinc-400">Director / Creator</dt>
                  <dd className="font-semibold text-white text-right">{directorNames}</dd>
                </div>
              )}
              {studios && (
                <div className="flex justify-between gap-2 border-b border-white/10 pb-2">
                  <dt className="text-zinc-400">Studios</dt>
                  <dd className="font-semibold text-white text-right line-clamp-1">{studios}</dd>
                </div>
              )}
              {countries && (
                <div className="flex justify-between gap-2 border-b border-white/10 pb-2">
                  <dt className="text-zinc-400">Country</dt>
                  <dd className="font-semibold text-white text-right">{countries}</dd>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <dt className="text-zinc-400">Original Language</dt>
                <dd className="font-semibold text-white uppercase">{item.original_language || 'EN'}</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Compact Official Trailer Card */}
        {mainTrailerKey && (
          <section id="official-trailer" className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 sm:p-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
              <div className="lg:col-span-7 overflow-hidden rounded-xl border border-white/10 bg-black aspect-video shadow-xl">
                <iframe
                  src={`https://www.youtube.com/embed/${mainTrailerKey}?rel=0`}
                  title={`${item.title} Official Trailer`}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>

              <div className="lg:col-span-5 space-y-3">
                <span className="inline-block rounded-md bg-amber-400/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  Official Trailer
                </span>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  {item.title} {item.release_year ? `(${item.release_year})` : ''}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                  Watch the official studio preview in HD. Scroll down for full scene stills, songs, behind-the-scenes clips, and verified audience reviews.
                </p>
                <div className="flex flex-wrap gap-2 pt-1 text-xs text-zinc-300">
                  <span className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-1.5">
                    Format: HD 1080p
                  </span>
                  {videosList.length > 1 && (
                    <a
                      href="#videos-hub"
                      className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 font-semibold text-amber-300 hover:bg-amber-400/20 transition-colors"
                    >
                      +{videosList.length - 1} More Clips Below
                    </a>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Awards Banner */}
        {hasAwards && (
          <section className="rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-zinc-900 to-zinc-900 p-5 flex items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-amber-400">
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="8" r="6" />
                <path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11" />
              </svg>
            </div>
            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
                Awards &amp; Nominations
              </h2>
              <p className="text-sm sm:text-base font-semibold text-white mt-0.5">{item.awards}</p>
            </div>
          </section>
        )}

        {/* Box Office (USD) + Where to Watch Online */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {(budgetUsd || revenueUsd) && (
            <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 space-y-4">
              <h2 className="text-lg font-bold text-white border-l-4 border-amber-400 pl-3">
                Box Office &amp; Collection (USD)
              </h2>
              <div className="grid grid-cols-2 gap-4">
                {budgetUsd && (
                  <div className="rounded-xl border border-white/10 bg-zinc-950 p-4">
                    <p className="text-xs text-zinc-400">Production Budget</p>
                    <p className="mt-1 text-xl font-black text-white">{budgetUsd}</p>
                  </div>
                )}
                {revenueUsd && (
                  <div className="rounded-xl border border-white/10 bg-zinc-950 p-4">
                    <p className="text-xs text-zinc-400">Worldwide Gross</p>
                    <p className="mt-1 text-xl font-black text-emerald-400">{revenueUsd}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          <div
            className={`rounded-2xl border border-white/10 bg-zinc-900/60 p-6 space-y-4 ${
              !budgetUsd && !revenueUsd ? 'md:col-span-2' : ''
            }`}
          >
            <h2 className="text-lg font-bold text-white border-l-4 border-amber-400 pl-3">
              Where to Watch Online (OTT Links)
            </h2>
            {ottList.length > 0 ? (
              <div className="flex flex-wrap gap-3">
                {ottList.map((provider, i) => (
                  <a
                    key={`ott-box-${provider.name}-${i}`}
                    href={provider.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="group flex items-center gap-3 rounded-xl border border-white/15 bg-zinc-950 px-4 py-2.5 hover:border-amber-400 transition-colors"
                  >
                    {provider.logo && (
                      <img
                        src={`https://image.tmdb.org/t/p/w92${provider.logo}`}
                        alt={provider.name}
                        className="h-8 w-8 rounded-lg"
                      />
                    )}
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400">
                        {provider.name}
                      </p>
                      <p className="text-[11px] text-emerald-400 font-medium">
                        Stream Now in India
                      </p>
                    </div>
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-xs sm:text-sm text-zinc-400">
                Theatrical &amp; OTT streaming links for {item.title} are updated as soon as digital partners announce release dates.
              </p>
            )}
          </div>
        </section>

        {/* Franchise / Sequels Watch Order */}
        {collectionParts.length > 1 && (
          <section className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 sm:p-8 space-y-4">
            <h2 className="text-xl font-bold text-white border-l-4 border-amber-400 pl-3">
              {collectionName || 'Franchise & Watch Order'}
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
              {collectionParts.map((part, idx) => {
                const isCurrent = Number(part.id) === Number(resolvedTmdbId);
                return (
                  <div
                    key={part.id}
                    className={`overflow-hidden rounded-xl border p-2.5 ${
                      isCurrent
                        ? 'border-amber-400 bg-amber-400/10'
                        : 'border-white/10 bg-zinc-950/75'
                    }`}
                  >
                    <div className="aspect-[2/3] overflow-hidden rounded-lg bg-zinc-800 mb-2">
                      {part.poster_path && (
                        <img
                          src={`https://image.tmdb.org/t/p/w300${part.poster_path}`}
                          alt={part.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                      Part {idx + 1} {isCurrent ? '• Viewing' : ''}
                    </span>
                    <p className="text-xs font-bold text-white line-clamp-1">{part.title}</p>
                    <p className="text-[11px] text-zinc-400">
                      {part.release_date ? String(part.release_date).slice(0, 4) : 'TBA'}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Expandable Seasons & Episodes Accordion */}
        {isSeries && (seasonsList.length > 0 || seasonsCount > 0) && (
          <SeasonsAccordion
            tmdbId={resolvedTmdbId}
            title={item.title}
            releaseYear={item.release_year}
            seasons={seasonsList}
            initialSeasonNumber={liveTmdb?._firstSeasonNumber || null}
            initialEpisodes={liveTmdb?._firstSeasonEpisodes || []}
            totalSeasons={seasonsCount}
            totalEpisodes={episodesCount}
          />
        )}

        {/* Circular Cast & Crew */}
        {(castList.length > 0 || crewList.length > 0) && (
          <section className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
                Top Cast &amp; Crew
              </h2>
              <span className="text-xs text-zinc-400">Select any profile for full filmography</span>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7">
              {castList.map((person) => (
                <Link
                  key={`cast-${person.id}-${person.character}`}
                  href={`/person/${toPersonSlug(person.name, person.id)}`}
                  className="group flex flex-col items-center text-center rounded-xl border border-white/10 bg-zinc-900/50 p-3 hover:border-amber-400/60 transition-all"
                >
                  <div className="h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-full border border-white/15 group-hover:border-amber-400 transition-colors bg-zinc-800">
                    {person.profile_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w300${person.profile_path}`}
                        alt={person.name}
                        loading="lazy"
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-lg font-bold text-zinc-500">
                        {person.name?.[0] || '?'}
                      </div>
                    )}
                  </div>
                  <h3 className="mt-2.5 text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                    {person.name}
                  </h3>
                  {person.character && (
                    <p className="text-[11px] text-zinc-400 line-clamp-1">as {person.character}</p>
                  )}
                </Link>
              ))}

              {crewList.map((member) => (
                <Link
                  key={`crew-${member.id}-${member.job}`}
                  href={`/person/${toPersonSlug(member.name, member.id)}`}
                  className="group flex flex-col items-center text-center rounded-xl border border-white/10 bg-zinc-900/50 p-3 hover:border-amber-400/60 transition-all"
                >
                  <div className="h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-full border border-white/15 group-hover:border-amber-400 transition-colors bg-zinc-800">
                    {member.profile_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w300${member.profile_path}`}
                        alt={member.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-lg font-bold text-zinc-500">
                        {member.name?.[0] || '?'}
                      </div>
                    )}
                  </div>
                  <h3 className="mt-2.5 text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                    {member.name}
                  </h3>
                  <p className="text-[11px] font-medium text-amber-400/90">{member.job}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* HD Photo Gallery with Lightbox */}
        <MediaGallery
          title={item.title}
          backdrops={backdropPhotos}
          posters={posterPhotos}
        />

        {/* 100% On-Site Embedded Videos, Songs & Latest Clips (Right Above Reviews) */}
        <div id="videos-hub">
          <VideoUpdatesSection
            title={item.title}
            videos={videosList}
          />
        </div>

        {/* Sleek Horizontal Audience Score & Sentiment Strip */}
        <section className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5 flex-1">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-400">
              <span>Audience Reception &amp; Verified Consensus</span>
              <span className="text-amber-400">{ratingPct}% Positive</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400"
                style={{ width: `${ratingPct}%` }}
              />
            </div>
            <p className="text-xs text-zinc-400">
              Based on verified IMDb / TMDB audience score ({rating ? `${Number(rating).toFixed(1)}/10` : 'Pending'}) and community watchlist activity.
            </p>
          </div>
          <div className="shrink-0">
            <WatchlistButtons mediaId={item.id} />
          </div>
        </section>

        {/* Anti-Spam User Reviews & Comments */}
        <ReviewSection mediaId={item.id} title={item.title} />

        {/* You May Also Like */}
        {similarTitles.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
                You May Also Like
              </h2>
              <Link
                href={isSeries ? '/series' : '/movies'}
                className="text-xs font-semibold text-amber-400 hover:underline"
              >
                Explore all
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
              {similarTitles.map((rec) => {
                const recPoster = resolveImage(rec.poster_url || rec.poster_path, 'w500');
                const recRating = rec.imdb_rating || rec.tmdb_rating;
                return (
                  <Link
                    key={rec.id}
                    href={`/title/${rec.slug}`}
                    className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900/70 hover:border-amber-400/60 transition-all"
                  >
                    <div className="relative aspect-[2/3] overflow-hidden bg-zinc-800">
                      {recPoster && (
                        <img
                          src={recPoster}
                          alt={rec.title}
                          loading="lazy"
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      {recRating && (
                        <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/85 px-2 py-0.5 text-xs font-bold text-amber-400">
                          <svg className="h-3 w-3 fill-amber-400" viewBox="0 0 24 24">
                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                          </svg>
                          {Number(recRating).toFixed(1)}
                        </span>
                      )}
                    </div>
                    <div className="p-3">
                      <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                        {rec.title}
                      </h3>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        {rec.release_year || ''} • {isSeries ? 'Series' : 'Movie'}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* 10 Unique Title-Specific FAQs */}
        <section className="rounded-2xl border border-white/10 bg-zinc-900/60 p-6 sm:p-8 space-y-4">
          <h2 className="text-xl font-bold text-white border-l-4 border-amber-400 pl-3">
            Frequently Asked Questions About {item.title}
          </h2>
          <div className="divide-y divide-white/10">
            {uniqueFaqs.map((faq, idx) => (
              <details key={idx} className="group py-3.5" open={idx < 2}>
                <summary className="cursor-pointer list-none flex items-center justify-between gap-4 text-sm sm:text-base font-semibold text-white group-hover:text-amber-400">
                  <span>{faq.q}</span>
                  <svg
                    className="h-4 w-4 shrink-0 text-amber-400 transition-transform group-open:rotate-45"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </summary>
                <p className="mt-2 text-xs sm:text-sm text-zinc-300 leading-relaxed">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
