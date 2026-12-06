import Link from 'next/link';
import { getSupabaseServer } from '../lib/supabaseServer';
import {
  classifyContentType,
  detectIndustry,
  getTodayIstIso,
  normalizeMediaCard,
} from '../lib/catalogQueries';
import { getPopularCelebritiesByIndustry } from '../lib/bornToday';
import BornTodaySection from '../components/BornTodaySection';
import HeroSlider from '../components/HeroSlider';
import HomeMediaGrid from '../components/HomeMediaGrid';
import PopularCelebritiesSection from '../components/PopularCelebritiesSection';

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

async function getFastHomepageData() {
  const supabase = getSupabaseServer();
  const todayIst = getTodayIstIso();

  // Single lightweight query instead of 7 separate DB calls
  const { data: mediaRows } = await supabase
    .from('media_items')
    .select(
      'id, tmdb_id, slug, title, name, poster_url, poster_path, backdrop_url, backdrop_path, release_date, release_year, media_type, original_language, origin_country, genres, imdb_rating, tmdb_rating, popularity'
    )
    .order('popularity', { ascending: false })
    .limit(350);

  const rows = Array.isArray(mediaRows) ? mediaRows : [];
  const allNormalized = [];

  for (const row of rows) {
    if (!row?.slug || !(row?.title || row?.name)) continue;
    const card = normalizeMediaCard(row, todayIst);
    card.industry = detectIndustry(row);
    card.contentType = classifyContentType(row);
    allNormalized.push(card);
  }

  const releasedScripted = allNormalized.filter(
    (i) => !i.isUpcoming && i.contentType !== 'tv_show'
  );

  const trendingReleased = releasedScripted.slice(0, 10);

  const bollywoodMovies = releasedScripted
    .filter((i) => i.industry === 'bollywood' && i.contentType === 'movie')
    .slice(0, 6);

  const bollywoodSeries = releasedScripted
    .filter((i) => i.industry === 'bollywood' && i.contentType === 'series')
    .slice(0, 6);

  const hollywoodMovies = releasedScripted
    .filter((i) => i.industry === 'hollywood' && i.contentType === 'movie')
    .slice(0, 6);

  const hollywoodSeries = releasedScripted
    .filter((i) => i.industry === 'hollywood' && i.contentType === 'series')
    .slice(0, 6);

  const southBlockbusters = releasedScripted
    .filter((i) => i.industry === 'south')
    .slice(0, 6);

  const mostAnticipatedUpcoming = allNormalized
    .filter((i) => i.isUpcoming && i.contentType !== 'tv_show')
    .sort(
      (a, b) =>
        (b.poster_url || b.poster_path ? 1 : 0) - (a.poster_url || a.poster_path ? 1 : 0) ||
        b.popularity - a.popularity
    )
    .slice(0, 6);

  const tvShows = allNormalized
    .filter((i) => i.contentType === 'tv_show')
    .slice(0, 6);

  return {
    trendingReleased,
    bollywoodMovies,
    bollywoodSeries,
    hollywoodMovies,
    hollywoodSeries,
    southBlockbusters,
    mostAnticipatedUpcoming,
    tvShows,
  };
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
      <HomeMediaGrid items={items} isUpcomingRow={isUpcomingRow} />
    </section>
  );
}

export default async function HomePage() {
  const [homeData, starsByIndustry] = await Promise.all([
    getFastHomepageData(),
    getPopularCelebritiesByIndustry(),
  ]);

  const {
    trendingReleased,
    bollywoodMovies,
    bollywoodSeries,
    hollywoodMovies,
    hollywoodSeries,
    southBlockbusters,
    mostAnticipatedUpcoming,
    tvShows,
  } = homeData;

  const sliderItems =
    trendingReleased.length > 0
      ? trendingReleased.slice(0, 6)
      : [...bollywoodMovies, ...hollywoodMovies].slice(0, 6);

  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[24rem] bg-gradient-to-b from-amber-500/[0.08] to-transparent" />

      <div className="relative mx-auto max-w-7xl px-3.5 sm:px-4 py-6 sm:py-8 pb-16 space-y-11">
        <HeroSlider slides={sliderItems} />

        {trendingReleased.length > 0 && (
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
            <HomeMediaGrid items={trendingReleased} isRanked />
          </section>
        )}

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

        {/* Compact Mobile-Friendly Genre Strip */}
        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-6 space-y-3.5">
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
          <div className="grid grid-cols-4 gap-2 lg:grid-cols-8">
            {GENRE_QUICK_LINKS.map((g) => (
              <Link
                key={g.slug}
                href={`/genre/${g.slug}`}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/40 px-2 py-2 sm:px-3 sm:py-2.5 text-[11px] sm:text-xs font-bold text-zinc-200 hover:border-amber-400/70 hover:bg-amber-400/10 hover:text-amber-300 transition-colors"
              >
                <span>{g.icon}</span>
                <span className="truncate">{g.label}</span>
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
          items={tvShows}
        />
      </div>
    </div>
  );
}
