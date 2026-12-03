import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSupabaseServer } from '../../../lib/supabaseServer';
import WatchlistButtons from '../../../components/WatchlistButtons';
import ReviewSection from '../../../components/ReviewSection';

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
  if (Array.isArray(raw)) return raw.map((g) => (typeof g === 'string' ? g : g?.name)).filter(Boolean);
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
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
  if (fallbackLink) return fallbackLink;
  return `https://www.google.com/search?q=${encodeURIComponent(`${title} watch online ${providerName}`)}`;
}

async function fetchLiveTmdbEnrichment(item) {
  const apiKey = process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY;
  if (!apiKey || !item?.tmdb_id) return null;

  const type = item.media_type === 'tv' ? 'tv' : 'movie';
  try {
    const res = await fetch(
      `https://api.themoviedb.org/3/${type}/${item.tmdb_id}?api_key=${apiKey}&append_to_response=credits,videos,images,watch/providers&include_image_language=en,hi,ta,te,null`,
      { next: { revalidate: 86400 } }
    );
    if (!res.ok) return null;
    const details = await res.json();

    let season1Episodes = [];
    if (type === 'tv') {
      const validSeasons = (details.seasons || []).filter((s) => s.season_number > 0);
      const targetSeason = validSeasons[0]?.season_number || 1;
      const epRes = await fetch(
        `https://api.themoviedb.org/3/tv/${item.tmdb_id}/season/${targetSeason}?api_key=${apiKey}`,
        { next: { revalidate: 86400 } }
      );
      if (epRes.ok) {
        const epJson = await epRes.json();
        season1Episodes = epJson.episodes || [];
      }
    }

    return { ...details, _episodes: season1Episodes };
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

  const liveTmdb = item.tmdb_id ? await fetchLiveTmdbEnrichment(item) : null;

  const genres = parseGenres(item.genres);
  const rating = item.imdb_rating || item.tmdb_rating;
  const isSeries = item.media_type === 'tv';

  const posterSrc = resolveImage(item.poster_url || item.poster_path, 'w500');
  const backdropSrc = resolveImage(item.backdrop_url || item.backdrop_path, 'w1280');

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
          .filter((c) => ['Director', 'Creator', 'Writer', 'Producer'].includes(c.job))
          .slice(0, 6)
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
          .slice(0, 6)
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

  const extraVideos = videosList.filter((v) => v.key && v.key !== mainTrailerKey).slice(0, 4);

  const photosList =
    Array.isArray(item.images_data) && item.images_data.length > 0
      ? item.images_data
      : [
          ...(liveTmdb?.images?.backdrops || []).slice(0, 8).map((img) => img.file_path),
          ...(liveTmdb?.images?.posters || []).slice(0, 4).map((img) => img.file_path),
        ].slice(0, 8);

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

  const episodesList = liveTmdb?._episodes || [];
  const seasonsCount = item.seasons_count || liveTmdb?.number_of_seasons || seasonsList.length || 0;
  const episodesCount =
    item.episodes_count ||
    liveTmdb?.number_of_episodes ||
    seasonsList.reduce((acc, s) => acc + Number(s.episode_count || 0), 0);

  const budgetUsd = formatUsd(item.budget || liveTmdb?.budget);
  const revenueUsd = formatUsd(item.revenue || liveTmdb?.revenue);
  const hasAwards = item.awards && item.awards !== 'N/A';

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
        ? `${item.title} is available to stream or rent in India on ${ottNames}. Direct streaming links are provided in the Where to Watch section above.`
        : `Digital OTT streaming rights for ${item.title} are updated as soon as Netflix, Prime Video, JioHotstar, or other platforms announce streaming dates.`,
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
        ? `${item.title} consists of ${seasonsCount || 'multiple'} season(s)${episodesCount ? ` with a total of ${episodesCount} episodes` : ''}.`
        : directorNames
        ? `${item.title} is directed by ${directorNames}.`
        : `Direction and production credits for ${item.title} are available in the crew section.`,
    },
    {
      q: isSeries
        ? `Is ${item.title} a movie or a web series?`
        : `What was the worldwide box office collection of ${item.title}?`,
      a: isSeries
        ? `${item.title} is a series / television show${genres.length ? ` spanning ${genres.join(', ')}` : ''}.`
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
      q: `What is the runtime and original language of ${item.title}?`,
      a: `${item.title} was originally produced in ${(item.original_language || 'EN').toUpperCase()}${item.runtime ? ` with a runtime of ${item.runtime} minutes` : ''}.`,
    },
    {
      q: `Can I watch the official trailer of ${item.title} here?`,
      a: mainTrailerKey
        ? `Yes, the official YouTube trailer and promotional video clips for ${item.title} are embedded directly at the top of this page.`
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
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-10 space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Top Hero: Title Header + Poster + Top Auto-Trailer Player */}
      <section className="rounded-3xl border border-zinc-800 bg-zinc-900/75 p-5 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <span className="rounded-md bg-amber-400/15 px-2 py-0.5 font-bold uppercase text-amber-400">
                {isSeries ? 'Web Series / TV' : 'Feature Film'}
              </span>
              {item.release_year && <span>• {item.release_year}</span>}
              {isSeries && seasonsCount > 0 && (
                <span>
                  • {seasonsCount} Season{seasonsCount === 1 ? '' : 's'}
                  {episodesCount > 0 ? ` (${episodesCount} Episodes)` : ''}
                </span>
              )}
              {item.runtime > 0 && <span>• {item.runtime} min</span>}
              {item.original_language && (
                <span>• {item.original_language.toUpperCase()}</span>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              {item.title}
            </h1>

            {item.tagline && (
              <p className="text-xs sm:text-sm italic text-zinc-400">&ldquo;{item.tagline}&rdquo;</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                IMDb / Score
              </p>
              <p className="text-lg font-black text-amber-400">
                ★ {rating ? Number(rating).toFixed(1) : 'NR'}
                <span className="text-xs font-normal text-zinc-500">/10</span>
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Popularity Meter
              </p>
              <p className="text-lg font-black text-emerald-400">
                ▲ #{popularityRank}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-3 flex justify-center lg:block">
            <div className="w-52 sm:w-60 lg:w-full overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-800 shadow-xl aspect-[2/3]">
              {posterSrc ? (
                <img
                  src={posterSrc}
                  alt={item.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-4 text-center text-sm text-zinc-500">
                  {item.title}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-9 flex flex-col justify-between space-y-5">
            {mainTrailerKey ? (
              <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-black aspect-video shadow-2xl">
                <iframe
                  src={`https://www.youtube.com/embed/${mainTrailerKey}?autoplay=1&mute=1&rel=0`}
                  title={`${item.title} Official Trailer`}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
            ) : backdropSrc ? (
              <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 aspect-video">
                <img
                  src={backdropSrc}
                  alt={item.title}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : null}

            <div className="space-y-4">
              {genres.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {genres.map((g) => (
                    <Link
                      key={g}
                      href={`/browse?genre=${encodeURIComponent(g)}`}
                      className="rounded-full border border-zinc-700 bg-zinc-950 px-3 py-1 text-xs font-semibold text-zinc-200 hover:border-amber-400 hover:text-amber-400"
                    >
                      {g}
                    </Link>
                  ))}
                </div>
              )}

              {item.overview && (
                <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
                  {item.overview}
                </p>
              )}

              <WatchlistButtons mediaId={item.id} />
            </div>
          </div>
        </div>
      </section>

      {/* Awards & Nominations Banner */}
      {hasAwards && (
        <section className="rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/15 via-zinc-900 to-zinc-900 p-5 flex items-center gap-4">
          <span className="text-3xl">🏆</span>
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-amber-400">
              Awards &amp; Nominations
            </h2>
            <p className="text-sm sm:text-base font-semibold text-white mt-0.5">{item.awards}</p>
          </div>
        </section>
      )}

      {/* Box Office (USD) + Clickable OTT Watch Links (Netflix, Prime, JioHotstar) */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {(budgetUsd || revenueUsd) && (
          <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-white border-l-4 border-amber-400 pl-3">
              Box Office &amp; Collection (USD)
            </h2>
            <div className="grid grid-cols-2 gap-4">
              {budgetUsd && (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
                  <p className="text-xs text-zinc-400">Production Budget</p>
                  <p className="mt-1 text-xl font-black text-white">{budgetUsd}</p>
                </div>
              )}
              {revenueUsd && (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
                  <p className="text-xs text-zinc-400">Worldwide Gross</p>
                  <p className="mt-1 text-xl font-black text-emerald-400">{revenueUsd}</p>
                </div>
              )}
            </div>
          </div>
        )}

        <div
          className={`rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4 ${
            !budgetUsd && !revenueUsd ? 'md:col-span-2' : ''
          }`}
        >
          <h2 className="text-lg font-extrabold text-white border-l-4 border-amber-400 pl-3">
            Where to Watch Online (OTT Links)
          </h2>
          {ottList.length > 0 ? (
            <div className="flex flex-wrap gap-3">
              {ottList.map((provider, i) => (
                <a
                  key={`${provider.name}-${i}`}
                  href={provider.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="group flex items-center gap-3 rounded-2xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 hover:border-amber-400 transition-colors"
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
                      {provider.name} ↗
                    </p>
                    <p className="text-[11px] text-emerald-400 font-semibold">
                      Watch Now in India
                    </p>
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <p className="text-xs sm:text-sm text-zinc-400">
              {item.status === 'Released'
                ? 'Currently screening in theatres or awaiting digital OTT premiere announcement.'
                : 'Theatrical & OTT streaming links will appear here upon official release.'}
            </p>
          )}
        </div>
      </section>

      {/* Web Series Seasons & Episode Names List */}
      {isSeries && (seasonsList.length > 0 || seasonsCount > 0 || episodesList.length > 0) && (
        <section className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
              Seasons &amp; Episodes List
            </h2>
            <span className="rounded-xl bg-amber-400/15 border border-amber-400/30 px-3.5 py-1 text-xs font-extrabold text-amber-400">
              {seasonsCount} Season{seasonsCount === 1 ? '' : 's'}
              {episodesCount ? ` • ${episodesCount} Total Episodes` : ''}
            </span>
          </div>

          {seasonsList.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {seasonsList.map((season) => (
                <div
                  key={season.id || season.season_number}
                  className="flex gap-3.5 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-3.5"
                >
                  <div className="h-24 w-16 shrink-0 overflow-hidden rounded-xl bg-zinc-800">
                    {season.poster_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w200${season.poster_path}`}
                        alt={season.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs font-bold text-zinc-500">
                        S{season.season_number}
                      </div>
                    )}
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-white">
                      {season.name || `Season ${season.season_number}`}
                    </h3>
                    <p className="text-xs font-semibold text-amber-400">
                      {season.episode_count || 0} Episodes
                      {season.air_date ? ` • ${String(season.air_date).slice(0, 4)}` : ''}
                    </p>
                    {season.overview && (
                      <p className="text-xs text-zinc-400 line-clamp-2">{season.overview}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Individual Episode Names & Details */}
          {episodesList.length > 0 && (
            <div className="space-y-3 pt-2">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-zinc-300">
                Season 1 Episode Guide ({episodesList.length} Episodes)
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {episodesList.map((ep) => (
                  <div
                    key={ep.id || ep.episode_number}
                    className="flex gap-3 rounded-2xl border border-zinc-800/90 bg-zinc-950/75 p-3"
                  >
                    {ep.still_path && (
                      <img
                        src={`https://image.tmdb.org/t/p/w300${ep.still_path}`}
                        alt={ep.name}
                        loading="lazy"
                        className="h-20 w-32 shrink-0 rounded-xl object-cover bg-zinc-800"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold text-amber-400">
                          EP {ep.episode_number}
                        </span>
                        {ep.runtime && (
                          <span className="text-[10px] text-zinc-500">{ep.runtime}m</span>
                        )}
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-white line-clamp-1">
                        {ep.name || `Episode ${ep.episode_number}`}
                      </h4>
                      {ep.overview && (
                        <p className="text-[11px] text-zinc-400 line-clamp-2">{ep.overview}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Why This Is Famous */}
      <section className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 sm:p-8 space-y-3">
        <h2 className="text-xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
          Why {item.title} Is Famous
        </h2>
        <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
          <strong>{item.title}</strong>
          {item.release_year ? ` (${item.release_year})` : ''} stands out among{' '}
          {genres.length ? genres.join(' and ') : 'modern'} releases
          {directorNames ? ` under the direction of ${directorNames}` : ''}.
          {leadNames ? ` Anchored by performances from ${leadNames}, ` : ' '}
          {rating
            ? `it has earned a strong ${Number(rating).toFixed(1)}/10 audience and critic rating`
            : 'it continues to draw strong viewer engagement'}
          {revenueUsd ? ` and collected ${revenueUsd} USD at the worldwide box office` : ''}
          {hasAwards ? `, alongside major recognition (${item.awards})` : ''}.
        </p>
      </section>

      {/* Circular Cast & Crew Section */}
      {(castList.length > 0 || crewList.length > 0) && (
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
              Top Cast &amp; Crew
            </h2>
            <span className="text-xs text-zinc-400">Click any person for full filmography</span>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7">
            {castList.map((person) => (
              <Link
                key={`cast-${person.id}-${person.character}`}
                href={`/person/${toPersonSlug(person.name, person.id)}`}
                className="group flex flex-col items-center text-center rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-3 hover:border-amber-400/60 transition-all"
              >
                <div className="h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-full border-2 border-zinc-700 group-hover:border-amber-400 transition-colors bg-zinc-800">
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
                className="group flex flex-col items-center text-center rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-3 hover:border-amber-400/60 transition-all"
              >
                <div className="h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-full border-2 border-zinc-700 group-hover:border-amber-400 transition-colors bg-zinc-800">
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
                <p className="text-[11px] font-semibold text-amber-400/90">{member.job}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Official Movie & Series Photo Gallery */}
      {photosList.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
            {item.title} Photos &amp; Stills ({photosList.length})
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {photosList.map((path, idx) => {
              const src = resolveImage(path, 'w780');
              if (!src) return null;
              return (
                <div
                  key={`${path}-${idx}`}
                  className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 aspect-video"
                >
                  <img
                    src={src}
                    alt={`${item.title} still ${idx + 1}`}
                    loading="lazy"
                    className="h-full w-full object-cover hover:scale-105 transition-transform duration-300"
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Related YouTube Videos */}
      {extraVideos.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
            Related Videos &amp; Teasers
          </h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {extraVideos.map((vid) => (
              <div
                key={vid.key}
                className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70"
              >
                <div className="aspect-video bg-black">
                  <iframe
                    src={`https://www.youtube.com/embed/${vid.key}`}
                    title={vid.name || `${item.title} clip`}
                    loading="lazy"
                    allowFullScreen
                    className="h-full w-full"
                  />
                </div>
                <div className="p-3.5">
                  <span className="text-[10px] font-bold uppercase text-amber-400">
                    {vid.type || 'Clip'}
                  </span>
                  <h3 className="text-sm font-bold text-white line-clamp-1">{vid.name}</h3>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Anti-Spam User Reviews Section */}
      <ReviewSection mediaId={item.id} title={item.title} />

      {/* 10 Unique Title-Specific FAQs */}
      <section className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 sm:p-8 space-y-4">
        <h2 className="text-xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
          Frequently Asked Questions About {item.title}
        </h2>
        <div className="divide-y divide-zinc-800">
          {uniqueFaqs.map((faq, idx) => (
            <details key={idx} className="group py-3.5" open={idx < 2}>
              <summary className="cursor-pointer list-none flex items-center justify-between gap-4 text-sm sm:text-base font-bold text-white group-hover:text-amber-400">
                <span>{faq.q}</span>
                <span className="text-amber-400 text-lg">+</span>
              </summary>
              <p className="mt-2 text-xs sm:text-sm text-zinc-300 leading-relaxed">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
