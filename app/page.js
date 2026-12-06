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

export const revalidate = 3600;

const resolvePoster = (item) => {
  const raw = item?.poster_url || item?.poster_path;
  if (!raw) return null;
  return raw.startsWith('http') ? raw : `https://image.tmdb.org/t/p/w500${raw.startsWith('/') ? '' : '/'}${raw}`;
};

function formatShortDate(isoDate) {
  if (!isoDate) return 'Coming Soon';
  const d = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d);
}

const getTypeLabel = (t) =>
  t === 'tv_show' ? 'TV Show' : t === 'series' || t === 'tv' ? 'Web Series' : 'Movie';

async function getTvShowsRow() {
  const supabase = getSupabaseServer();
  const todayIst = getTodayIstIso();
  const { data: mediaRows } = await supabase.from('media_items').select('*').limit(300);
  const rows = Array.isArray(mediaRows) ? mediaRows : [];
  return rows
    .filter((row) => row?.slug && (row?.title || row?.name) && classifyContentType(row) === 'tv_show')
    .map((row) => normalizeMediaCard(row, todayIst))
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 6);
}

function MediaRowSection({ title, subtitle, href, linkLabel = 'View All', items = [], isUpcomingRow = false }) {
  if (!items || items.length === 0) return null;
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">{title}</h2>
          {subtitle && <p className="mt-1 pl-4 text-xs text-zinc-400">{subtitle}</p>}
        </div>
        <Link href={href} className="text-xs font-extrabold text-amber-400 hover:underline">{linkLabel} &rarr;</Link>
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
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 to-transparent" />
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
  const [trendingReleased, bMovies, bSeries, hMovies, hSeries, southAll, upcomingAll, tvShows, starsByIndustry] =
    await Promise.all([
      getReleasedTrending(12),
      getHubCatalog({ industry: 'bollywood', mediaType: 'movie' }),
      getHubCatalog({ industry: 'bollywood', mediaType: 'series' }),
      getHubCatalog({ industry: 'hollywood', mediaType: 'movie' }),
      getHubCatalog({ industry: 'hollywood', mediaType: 'series' }),
      getHubCatalog({ industry: 'south', mediaType: 'scripted' }),
      getHubCatalog({ industry: 'all', mediaType: 'scripted', upcomingOnly: true }),
      getTvShowsRow(),
      getPopularCelebritiesByIndustry(),
    ]);

  const bollywoodMovies = bMovies.filter((i) => !i.isUpcoming).slice(0, 6);
  const bollywoodSeries = bSeries.filter((i) => !i.isUpcoming).slice(0, 6);
  const hollywoodMovies = hMovies.filter((i) => !i.isUpcoming).slice(0, 6);
  const hollywoodSeries = hSeries.filter((i) => !i.isUpcoming).slice(0, 6);
  const southBlockbusters = southAll.filter((i) => !i.isUpcoming).slice(0, 6);
  const mostAnticipatedUpcoming = [...upcomingAll]
    .sort((a, b) => (b.poster_url || b.poster_path ? 1 : 0) - (a.poster_url || a.poster_path ? 1 : 0) || b.popularity - a.popularity)
    .slice(0, 6);

  const sliderItems =
    trendingReleased.length > 0
      ? trendingReleased.slice(0, 6)
      : [...bollywoodMovies, ...hollywoodMovies].slice(0, 6);

  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-96 bg-gradient-to-b from-amber-500/[0.08] via-amber-500/[0.02] to-transparent" />
      <div className="relative mx-auto max-w-7xl px-4 py-6 sm:py-8 pb-16 space-y-12">
        <HeroSlider slides={sliderItems} />
        <MediaRowSection title="Trending Now" subtitle="Released movies & web series trending with audiences right now" href="/browse" linkLabel="Browse All" items={trendingReleased.slice(0, 6)} />
        <MediaRowSection title="Bollywood Movies" subtitle="Latest & popular Hindi cinema with verified ratings and streaming info" href="/bollywood-movies" linkLabel="All Bollywood Movies" items={bollywoodMovies} />
        <MediaRowSection title="Bollywood Web Series" subtitle="Top Hindi OTT series across Netflix, Prime Video, JioHotstar, Zee5 & SonyLIV" href="/bollywood-series" linkLabel="All Bollywood Series" items={bollywoodSeries} />
        <MediaRowSection title="Hollywood Movies" subtitle="Blockbuster English films, franchises & critically acclaimed hits" href="/hollywood-movies" linkLabel="All Hollywood Movies" items={hollywoodMovies} />
        <MediaRowSection title="Hollywood Web Series" subtitle="Top-rated global streaming series with season & episode guides" href="/hollywood-series" linkLabel="All Hollywood Series" items={hollywoodSeries} />
        <MediaRowSection title="South Indian Cinema" subtitle="Telugu, Tamil, Malayalam & Kannada hits" href="/south-movies" linkLabel="Explore South Cinema" items={southBlockbusters} />
        <MediaRowSection title="Most Anticipated Upcoming Releases" subtitle="Upcoming Bollywood, Hollywood & South releases with release dates & cast" href="/upcoming" linkLabel="Full Release Calendar" items={mostAnticipatedUpcoming} isUpcomingRow />

        <PopularCelebritiesSection starsByIndustry={starsByIndustry} />

        <BornTodaySection />
        <MediaRowSection title="TV & Reality Shows" subtitle="Daily TV serials, reality competitions & talk shows" href="/tv-shows" linkLabel="All TV Shows" items={tvShows} />
      </div>
    </div>
  );
}
