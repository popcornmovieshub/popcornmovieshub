import Link from 'next/link';
import { getSupabaseServer } from '../lib/supabaseServer';
import {
  classifyContentType,
  getHubCatalog,
  getReleasedTrending,
  getTodayIstIso,
  normalizeMediaCard,
} from '../lib/catalogQueries';
import { getPopularCelebritiesByIndustry } from '../lib/bornToday';
import BornTodaySection from '../components/BornTodaySection';
import HeroSlider from '../components/HeroSlider';
import PopularCelebritiesSection from '../components/PopularCelebritiesSection';
import WatchTrailersSection from '../components/WatchTrailersSection';

export const revalidate = 3600;

const GENRE_QUICK_LINKS = [
  { label: 'Action', slug: 'action', icon: '⚡' },
  { label: 'Thriller', slug: 'thriller', icon: '🔪' },
  { label: 'Sci-Fi', slug: 'sci-fi', icon: '🚀' },
  { label: 'Horror', slug: 'horror', icon: '👻' },
  { label: 'Romance', slug: 'romance', icon: '💫' },
  { label: 'Comedy', slug: 'comedy', icon: '🎭' },
  { label: 'Crime', slug: 'crime', icon: '🕵️' },
  { label: 'Drama', slug: 'drama', icon: '🎬' },
];

const resolvePoster = (item) => {
  const raw = item?.poster_url || item?.poster_path;
  if (!raw) return null;
  return raw.startsWith('http')
    ? raw
    : `https://image.tmdb.org/t/p/w500${raw.startsWith('/') ? '' : '/'}${raw}`;
};

const resolveBackdrop = (item) => {
  const raw = item?.backdrop_url || item?.backdrop_path || item?.poster_url || item?.poster_path;
  if (!raw) return null;
  return raw.startsWith('http')
    ? raw
    : `https://image.tmdb.org/t/p/w780${raw.startsWith('/') ? '' : '/'}${raw}`;
};

function extractYoutubeKey(rawVal) {
  if (!rawVal) return null;
  const str = String(rawVal).trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;
  const m = str.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function formatShortDate(isoDate) {
  if (!isoDate) return 'Coming Soon';
  const d = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

const getTypeLabel = (t) =>
  t === 'tv_show' ? 'TV Show' : t === 'series' || t === 'tv' ? 'Web Series' : 'Movie';

async function getHomepageExtras(candidateItems = []) {
  const supabase = getSupabaseServer();
  const todayIst = getTodayIstIso();
  const { data: mediaRows } = await supabase.from('media_items').select('*').limit(300);
  const rows = Array.isArray(mediaRows) ? mediaRows : [];

  const tvShows = rows
    .filter((row) => row?.slug && (row?.title || row?.name) && classifyContentType(row) === 'tv_show')
    .map((row) => normalizeMediaCard(row, todayIst))
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 6);

  const trailers = [];
  const usedSlugs = new Set();

  // 1. Check all DB rows for stored trailer keys/URLs
  for (const row of rows) {
    if (trailers.length >= 4) break;
    if (!row?.slug || usedSlugs.has(row.slug)) continue;
    const ytKey = extractYoutubeKey(
      row.trailer_key || row.trailer_url || row.youtube_id || row.video_key
    );
    if (!ytKey) continue;
    const norm = normalizeMediaCard(row, todayIst);
    usedSlugs.add(row.slug);
    trailers.push({
      id: row.id,
      slug: row.slug,
      title: norm.title,
      year: norm.release_year,
      mediaLabel: getTypeLabel(norm.media_type),
      rating: norm.displayRating ? norm.displayRating.toFixed(1) : null,
      backdropUrl: resolveBackdrop(row),
      youtubeKey: ytKey,
      videoType: 'Official Trailer',
    });
  }

  // 2. Fetch live trailers from TMDB for candidate items (using tmdb_id or id)
  const apiKey =
    process.env.TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY ||
    process.env.TMDB_ACCESS_TOKEN ||
    process.env.TMDB_READ_ACCESS_TOKEN ||
    '';

  if (trailers.length < 4 && apiKey && candidateItems.length > 0) {
    const isBearer = String(apiKey).length > 45;
    const headers = isBearer ? { Authorization: `Bearer ${apiKey}` } : {};
    const toCheck = candidateItems
      .filter((i) => (i?.tmdb_id || i?.id) && !usedSlugs.has(i.slug))
      .slice(0, 16);

    const videoResponses = await Promise.all(
      toCheck.map((item) => {
        const tid = item.tmdb_id || item.id;
        const mediaSegment = item.media_type === 'movie' ? 'movie' : 'tv';
        const baseUrl = `https://api.themoviedb.org/3/${mediaSegment}/${tid}/videos?language=en-US`;
        const finalUrl = isBearer ? baseUrl : `${baseUrl}&api_key=${encodeURIComponent(apiKey)}`;
        return fetch(finalUrl, { headers, next: { revalidate: 86400 } })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
      })
    );

    for (let i = 0; i < toCheck.length; i++) {
      if (trailers.length >= 4) break;
      const item = toCheck[i];
      const results = videoResponses[i]?.results || [];
      const ytVid =
        results.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
        results.find((v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser')) ||
        results.find((v) => v.site === 'YouTube');

      if (ytVid?.key) {
        usedSlugs.add(item.slug);
        trailers.push({
          id: item.id,
          slug: item.slug,
          title: item.title,
          year: item.release_year,
          mediaLabel: getTypeLabel(item.media_type),
          rating: item.displayRating ? item.displayRating.toFixed(1) : null,
          backdropUrl: resolveBackdrop(item),
          youtubeKey: ytVid.key,
          videoType: ytVid.type || 'Trailer',
        });
      }
    }
  }

  // 3. Guaranteed fallback using trending items so Watch Trailers section ALWAYS appears
  if (trailers.length < 4 && candidateItems.length > 0) {
    for (const item of candidateItems) {
      if (trailers.length >= 4) break;
      if (!item?.slug || usedSlugs.has(item.slug)) continue;
      usedSlugs.add(item.slug);
      trailers.push({
        id: item.id,
        slug: item.slug,
        title: item.title,
        year: item.release_year,
        mediaLabel: getTypeLabel(item.media_type),
        rating: item.displayRating ? item.displayRating.toFixed(1) : null,
        backdropUrl: resolveBackdrop(item),
        youtubeKey: null,
        searchQuery: `${item.title} ${item.release_year || ''} official trailer`.trim(),
        videoType: 'Official Trailer',
      });
    }
  }

  return { tvShows, trailers };
}

function TopTenLeaderboardSection({ items = [] }) {
  if (!items || items.length === 0) return null;
  const topList = items.slice(0, 10);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
              Top 10 Trending Today
            </h2>
            <span className="rounded-md bg-amber-400/15 border border-amber-400/30 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
              Live Rank
            </span>
          </div>
          <p className="mt-1 pl-4 text-xs text-zinc-400">
            Most-watched released movies &amp; web series right now
          </p>
        </div>
        <Link href="/browse" className="text-xs font-extrabold text-amber-400 hover:underline">
          Explore Full Charts &rarr;
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
        {topList.map((item, idx) => {
          const poster = resolvePoster(item);
          const rank = idx + 1;
          return (
            <Link
              key={`top10-${item.id}`}
              href={`/title/${item.slug}`}
              className="group relative flex flex-col rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3 hover:border-amber-400/70 hover:bg-white/[0.05] hover:shadow-2xl hover:shadow-amber-500/15 transition-all duration-300 hover:-translate-y-1.5"
            >
              <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-zinc-900 ring-1 ring-white/10 group-hover:ring-amber-400/80 shadow-lg">
                {poster ? (
                  <img
                    src={poster}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-zinc-800 p-2 text-center text-xs text-zinc-400">
                    {item.title}
                  </div>
                )}

                <span className="absolute top-2.5 left-2.5 rounded-lg bg-amber-400 px-2.5 py-0.5 text-xs font-black text-zinc-950 shadow-md">
                  #{rank}
                </span>

                {item.displayRating && (
                  <span className="absolute top-2.5 right-2.5 rounded-md border border-white/15 bg-black/80 px-2 py-0.5 text-xs font-extrabold text-amber-400 backdrop-blur-md">
                    &#9733; {item.displayRating.toFixed(1)}
                  </span>
                )}
              </div>

              <div className="mt-2.5 space-y-0.5 px-0.5">
                <h3 className="text-xs sm:text-sm font-bold text-zinc-100 group-hover:text-amber-400 transition-colors line-clamp-1">
                  {item.title}
                </h3>
                <p className="text-[11px] text-zinc-400 line-clamp-1">
                  {item.release_year || '2026'} &bull; {getTypeLabel(item.media_type)}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function MediaRowSection({
  title,
  subtitle,
  href,
  linkLabel = 'View All',
  items = [],
  isUpcomingRow = false,
}) {
  if (!items || items.length === 0) return null;
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
            {title}
          </h2>
          {subtitle && <p className="mt-1 pl-4 text-xs text-zinc-400">{subtitle}</p>}
        </div>
        <Link href={href} className="text-xs font-extrabold text-amber-400 hover:underline">
          {linkLabel} &rarr;
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
        {items.slice(0, 6).map((item) => {
          const poster = resolvePoster(item);
          return (
            <Link
              key={item.id}
              href={`/title/${item.slug}`}
              className="group flex flex-col space-y-2 transition-transform duration-300 hover:-translate-y-1.5"
            >
              <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl bg-zinc-900 ring-1 ring-white/10 group-hover:ring-amber-400/75 group-hover:shadow-2xl group-hover:shadow-amber-500/15 transition-all duration-300">
                {poster ? (
                  <img
                    src={poster}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-950 p-3 text-center text-xs text-zinc-400">
                    {item.title}
                  </div>
                )}

                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

                <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 flex items-center justify-center opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
                  <span className="w-full rounded-lg border border-white/20 bg-black/75 py-1.5 text-center text-[11px] font-bold text-white backdrop-blur-md">
                    View Details &rarr;
                  </span>
                </div>

                {isUpcomingRow || item.isUpcoming ? (
                  <span className="absolute top-2.5 right-2.5 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-zinc-950 shadow-md">
                    {formatShortDate(item.release_date)}
                  </span>
                ) : (
                  item.displayRating && (
                    <span className="absolute top-2.5 right-2.5 rounded-md border border-white/15 bg-black/75 px-2 py-0.5 text-xs font-extrabold text-amber-400 backdrop-blur-md">
                      &#9733; {item.displayRating.toFixed(1)}
                    </span>
                  )
                )}
              </div>
              <div className="space-y-0.5 px-0.5">
                <h3 className="text-xs sm:text-sm font-bold text-zinc-100 group-hover:text-amber-400 transition-colors line-clamp-1">
                  {item.title}
                </h3>
                <p className="text-[11px] text-zinc-400 line-clamp-1">
                  {item.release_year || 'TBA'} &bull; {getTypeLabel(item.media_type)}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default async function HomePage() {
  const [
    trendingReleased,
    bMovies,
    bSeries,
    hMovies,
    hSeries,
    southAll,
    upcomingAll,
    starsByIndustry,
  ] = await Promise.all([
    getReleasedTrending(12),
    getHubCatalog({ industry: 'bollywood', mediaType: 'movie' }),
    getHubCatalog({ industry: 'bollywood', mediaType: 'series' }),
    getHubCatalog({ industry: 'hollywood', mediaType: 'movie' }),
    getHubCatalog({ industry: 'hollywood', mediaType: 'series' }),
    getHubCatalog({ industry: 'south', mediaType: 'scripted' }),
    getHubCatalog({ industry: 'all', mediaType: 'scripted', upcomingOnly: true }),
    getPopularCelebritiesByIndustry(),
  ]);

  const bollywoodMovies = bMovies.filter((i) => !i.isUpcoming).slice(0, 6);
  const bollywoodSeries = bSeries.filter((i) => !i.isUpcoming).slice(0, 6);
  const hollywoodMovies = hMovies.filter((i) => !i.isUpcoming).slice(0, 6);
  const hollywoodSeries = hSeries.filter((i) => !i.isUpcoming).slice(0, 6);
  const southBlockbusters = southAll.filter((i) => !i.isUpcoming).slice(0, 6);
  const mostAnticipatedUpcoming = [...upcomingAll]
    .sort(
      (a, b) =>
        (b.poster_url || b.poster_path ? 1 : 0) - (a.poster_url || a.poster_path ? 1 : 0) ||
        b.popularity - a.popularity
    )
    .slice(0, 6);

  const sliderItems =
    trendingReleased.length > 0
      ? trendingReleased.slice(0, 6)
      : [...bollywoodMovies, ...hollywoodMovies].slice(0, 6);

  const extras = await getHomepageExtras([
    ...trendingReleased.slice(0, 6),
    ...bollywoodMovies.slice(0, 4),
    ...hollywoodMovies.slice(0, 4),
    ...southBlockbusters.slice(0, 3),
    ...mostAnticipatedUpcoming.slice(0, 3),
  ]);

  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[28rem] bg-gradient-to-b from-amber-500/[0.09] via-amber-500/[0.02] to-transparent" />

      <div className="relative mx-auto max-w-7xl px-4 py-6 sm:py-8 pb-16 space-y-12">
        <HeroSlider slides={sliderItems} />

        {/* Top 10 Ranked Leaderboard */}
        <TopTenLeaderboardSection items={trendingReleased} />

        {/* Interactive Watch Latest Trailers Section */}
        <WatchTrailersSection trailers={extras.trailers} />

        <MediaRowSection
          title="Bollywood Movies"
          subtitle="Latest & popular Hindi cinema with verified ratings and streaming info"
          href="/bollywood-movies"
          linkLabel="All Bollywood Movies"
          items={bollywoodMovies}
        />

        <MediaRowSection
          title="Bollywood Web Series"
          subtitle="Top Hindi OTT series across Netflix, Prime Video, JioHotstar, Zee5 & SonyLIV"
          href="/bollywood-series"
          linkLabel="All Bollywood Series"
          items={bollywoodSeries}
        />

        {/* Explore By Genre Strip */}
        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white border-l-4 border-amber-400 pl-3">
                Explore by Mood &amp; Genre
              </h2>
              <p className="mt-1 pl-4 text-xs text-zinc-400">
                Jump directly into top-rated films &amp; series by genre
              </p>
            </div>
            <Link href="/browse" className="text-xs font-extrabold text-amber-400 hover:underline">
              All Genres &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
            {GENRE_QUICK_LINKS.map((g) => (
              <Link
                key={g.slug}
                href={`/genre/${g.slug}`}
                className="group flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-xs font-bold text-zinc-200 hover:border-amber-400/70 hover:bg-amber-400/10 hover:text-amber-300 transition-all hover:-translate-y-0.5"
              >
                <span>{g.icon}</span>
                <span>{g.label}</span>
              </Link>
            ))}
          </div>
        </section>

        <MediaRowSection
          title="Hollywood Movies"
          subtitle="Blockbuster English films, franchises & critically acclaimed hits"
          href="/hollywood-movies"
          linkLabel="All Hollywood Movies"
          items={hollywoodMovies}
        />

        <MediaRowSection
          title="Hollywood Web Series"
          subtitle="Top-rated global streaming series with season & episode guides"
          href="/hollywood-series"
          linkLabel="All Hollywood Series"
          items={hollywoodSeries}
        />

        <MediaRowSection
          title="South Indian Cinema"
          subtitle="Telugu, Tamil, Malayalam & Kannada hits"
          href="/south-movies"
          linkLabel="Explore South Cinema"
          items={southBlockbusters}
        />

        <MediaRowSection
          title="Most Anticipated Upcoming Releases"
          subtitle="Upcoming Bollywood, Hollywood & South releases with release dates & cast"
          href="/upcoming"
          linkLabel="Full Release Calendar"
          items={mostAnticipatedUpcoming}
          isUpcomingRow
        />

        <PopularCelebritiesSection starsByIndustry={starsByIndustry} />

        <BornTodaySection />

        <MediaRowSection
          title="TV & Reality Shows"
          subtitle="Daily TV serials, reality competitions & talk shows"
          href="/tv-shows"
          linkLabel="All TV Shows"
          items={extras.tvShows}
        />
      </div>
    </div>
  );
}
