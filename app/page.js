import Link from 'next/link';
import { getSupabaseServer } from '../lib/supabaseServer';
import {
  getHubCatalog,
  getReleasedTrending,
  getTodayIstIso,
  normalizeMediaCard,
} from '../lib/catalogQueries';
import { toPersonSlug } from '../lib/bornToday';
import BornTodaySection from '../components/BornTodaySection';

export const revalidate = 3600;

function resolvePoster(item) {
  const raw = item?.poster_url || item?.poster_path;
  if (!raw) return null;
  if (raw.startsWith('http')) return raw;
  return `https://image.tmdb.org/t/p/w500${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function resolveBackdrop(item) {
  const raw = item?.backdrop_path || item?.poster_url || item?.poster_path;
  if (!raw) return null;
  if (raw.startsWith('http')) return raw;
  return `https://image.tmdb.org/t/p/original${raw.startsWith('/') ? '' : '/'}${raw}`;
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

async function getHomepageExtras() {
  const supabase = getSupabaseServer();
  const todayIst = getTodayIstIso();

  const { data } = await supabase
    .from('media_items')
    .select(
      'id, tmdb_id, slug, title, media_type, poster_path, poster_url, backdrop_path, release_date, release_year, original_language, genres, popularity, imdb_rating, tmdb_rating, tmdb_votes, seasons_count, status, cast_data, crew_data'
    )
    .order('popularity', { ascending: false, nullsFirst: false })
    .limit(150);

  const rows = Array.isArray(data) ? data : [];

  // 1. Extract TV & Reality Shows
  const realityKeywords = [
    'bigg boss',
    'khatron ke khiladi',
    'indian idol',
    'kapil sharma',
    'kaun banega crorepati',
    'splitsvilla',
    'roadies',
    'shark tank',
    'masterchef',
    'tonight show',
    'daily show',
    'late show',
  ];

  const tvShows = rows
    .filter((row) => {
      if (!row?.slug || !row?.title) return false;
      const t = String(row.media_type || '').toLowerCase();
      const genres = Array.isArray(row.genres)
        ? row.genres.map((g) => String(typeof g === 'string' ? g : g?.name || '').toLowerCase())
        : [];
      const titleLower = String(row.title).toLowerCase();
      return (
        ['tv_show', 'reality', 'talk', 'news'].includes(t) ||
        genres.includes('reality') ||
        genres.includes('talk') ||
        realityKeywords.some((kw) => titleLower.includes(kw))
      );
    })
    .map((row) => normalizeMediaCard(row, todayIst))
    .slice(0, 6);

  // 2. Extract Popular Stars & Directors (clean, NO "12 Credits" badge)
  const starMap = new Map();
  for (const row of rows.slice(0, 80)) {
    const popWeight = Number(row.popularity || 1);
    const castList = Array.isArray(row.cast_data) ? row.cast_data.slice(0, 8) : [];
    const crewList = Array.isArray(row.crew_data)
      ? row.crew_data.filter((c) => c?.job === 'Director').slice(0, 2)
      : [];

    for (const c of castList) {
      if (!c?.id || !c?.name || !c?.profile_path) continue;
      const existing = starMap.get(c.id);
      if (existing) {
        existing.score += popWeight;
      } else {
        starMap.set(c.id, {
          id: Number(c.id),
          name: c.name,
          profilePath: c.profile_path,
          roleLabel: 'Actor',
          knownFor: row.title || '',
          score: popWeight,
        });
      }
    }

    for (const d of crewList) {
      if (!d?.id || !d?.name || !d?.profile_path) continue;
      const existing = starMap.get(d.id);
      if (existing) {
        existing.score += popWeight * 0.8;
      } else {
        starMap.set(d.id, {
          id: Number(d.id),
          name: d.name,
          profilePath: d.profile_path,
          roleLabel: 'Director',
          knownFor: row.title || '',
          score: popWeight * 0.8,
        });
      }
    }
  }

  const popularStars = Array.from(starMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  return { tvShows, popularStars };
}

function MediaRowSection({ title, subtitle, href, linkLabel = 'View All', items = [], isUpcomingRow = false }) {
  if (!items || items.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 pl-4 text-xs text-zinc-400">{subtitle}</p>
          )}
        </div>

        <Link
          href={href}
          className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-400 hover:underline"
        >
          <span>{linkLabel}</span>
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {items.slice(0, 6).map((item) => {
          const poster = resolvePoster(item);
          return (
            <Link
              key={item.id}
              href={`/title/${item.slug}`}
              className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900/70 hover:border-amber-400/60 transition-all"
            >
              <div className="relative aspect-[2/3] overflow-hidden bg-zinc-800">
                {poster ? (
                  <img
                    src={poster}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs text-zinc-500">
                    {item.title}
                  </div>
                )}

                {isUpcomingRow || item.isUpcoming ? (
                  <span className="absolute top-2 right-2 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-black shadow">
                    {formatShortDate(item.release_date)}
                  </span>
                ) : (
                  item.displayRating && (
                    <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/85 px-2 py-0.5 text-xs font-bold text-amber-400">
                      <svg className="h-3 w-3 fill-amber-400" viewBox="0 0 24 24">
                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                      </svg>
                      {item.displayRating.toFixed(1)}
                    </span>
                  )
                )}
              </div>

              <div className="p-3 space-y-1">
                <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                  {item.title}
                </h3>
                <p className="text-[11px] text-zinc-400 line-clamp-1">
                  {item.release_year || 'TBA'} •{' '}
                  {item.media_type === 'tv' ? 'Web Series' : 'Movie'}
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
    bollywoodMoviesAll,
    bollywoodSeriesAll,
    hollywoodMoviesAll,
    hollywoodSeriesAll,
    southAll,
    upcomingAll,
    extras,
  ] = await Promise.all([
    getReleasedTrending(12),
    getHubCatalog({ industry: 'bollywood', mediaType: 'movie' }),
    getHubCatalog({ industry: 'bollywood', mediaType: 'tv' }),
    getHubCatalog({ industry: 'hollywood', mediaType: 'movie' }),
    getHubCatalog({ industry: 'hollywood', mediaType: 'tv' }),
    getHubCatalog({ industry: 'south', mediaType: 'all' }),
    getHubCatalog({ industry: 'all', mediaType: 'all', upcomingOnly: true }),
    getHomepageExtras(),
  ]);

  const bollywoodMovies = bollywoodMoviesAll.filter((i) => !i.isUpcoming).slice(0, 6);
  const bollywoodSeries = bollywoodSeriesAll.filter((i) => !i.isUpcoming).slice(0, 6);
  const hollywoodMovies = hollywoodMoviesAll.filter((i) => !i.isUpcoming).slice(0, 6);
  const hollywoodSeries = hollywoodSeriesAll.filter((i) => !i.isUpcoming).slice(0, 6);
  const southBlockbusters = southAll.filter((i) => !i.isUpcoming).slice(0, 6);
  const mostAnticipatedUpcoming = [...upcomingAll]
    .sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0))
    .slice(0, 6);

  const featured = trendingReleased[0] || bollywoodMovies[0] || hollywoodMovies[0] || null;
  const upNext = trendingReleased.slice(1, 4);
  const heroBackdrop = featured ? resolveBackdrop(featured) : null;
  const heroPoster = featured ? resolvePoster(featured) : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8 pb-16 space-y-12">
      {/* 1. Hero Spotlight + Up Next (Released Hits Only) */}
      {featured && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 lg:col-span-8 min-h-[340px] sm:min-h-[420px] flex items-end">
            {heroBackdrop && (
              <img
                src={heroBackdrop}
                alt={featured.title}
                className="absolute inset-0 h-full w-full object-cover opacity-55"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/75 to-transparent" />

            <div className="relative z-10 flex w-full items-end gap-4 sm:gap-6 p-5 sm:p-8">
              {heroPoster && (
                <img
                  src={heroPoster}
                  alt={featured.title}
                  className="hidden sm:block h-44 w-30 shrink-0 rounded-xl border border-white/15 object-cover shadow-2xl"
                />
              )}

              <div className="space-y-3 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-amber-400 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-black">
                    Trending Now
                  </span>
                  {featured.displayRating && (
                    <span className="rounded-md bg-black/80 border border-white/15 px-2.5 py-0.5 text-xs font-bold text-amber-400">
                      ★ {featured.displayRating.toFixed(1)} {featured.ratingSource}
                    </span>
                  )}
                  <span className="text-xs font-semibold text-zinc-300">
                    {featured.release_year || ''} •{' '}
                    {featured.media_type === 'tv' ? 'Web Series' : 'Movie'}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
                  {featured.title}
                </h1>

                {featured.genres?.length > 0 && (
                  <p className="text-xs text-zinc-300">
                    {featured.genres.slice(0, 3).join(' • ')}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href={`/title/${featured.slug}`}
                    className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-black hover:bg-amber-300 transition-colors"
                  >
                    View Details & Where to Watch
                  </Link>
                  <Link
                    href="/browse"
                    className="rounded-xl border border-white/20 bg-black/60 px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:border-amber-400 transition-colors"
                  >
                    Explore All Titles
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Up Next Sidebar */}
          <div className="rounded-2xl border border-white/10 bg-zinc-900/70 p-5 lg:col-span-4 flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-amber-400 uppercase tracking-wider">
                Up Next
              </h2>
              <Link href="/browse" className="text-xs font-bold text-zinc-400 hover:text-white">
                Browse All →
              </Link>
            </div>

            <div className="space-y-3">
              {upNext.map((item) => {
                const thumb = resolvePoster(item);
                return (
                  <Link
                    key={`upnext-${item.id}`}
                    href={`/title/${item.slug}`}
                    className="group flex items-center gap-3.5 rounded-xl border border-white/5 bg-zinc-950/70 p-2.5 hover:border-amber-400/50 transition-colors"
                  >
                    <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-zinc-800">
                      {thumb && (
                        <img
                          src={thumb}
                          alt={item.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                        {item.title}
                      </h3>
                      <p className="text-[11px] text-zinc-400">
                        {item.release_year || ''} •{' '}
                        {item.media_type === 'tv' ? 'Web Series' : 'Movie'}
                      </p>
                      {item.displayRating && (
                        <span className="inline-block text-[11px] font-bold text-amber-400">
                          ★ {item.displayRating.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 2. Trending Now (Strictly Released & In Theatres — No Unreleased Movies) */}
      <MediaRowSection
        title="Trending Now"
        subtitle="Released movies & web series trending with audiences right now"
        href="/browse"
        linkLabel="Browse All"
        items={trendingReleased.slice(0, 6)}
      />

      {/* 3. Bollywood Movies */}
      <MediaRowSection
        title="Bollywood Movies"
        subtitle="Latest & popular Hindi cinema with verified ratings and streaming info"
        href="/bollywood-movies"
        linkLabel="All Bollywood Movies"
        items={bollywoodMovies}
      />

      {/* 4. Bollywood Web Series */}
      <MediaRowSection
        title="Bollywood Web Series"
        subtitle="Top Hindi OTT series across Netflix, Prime Video, JioHotstar, Zee5 & SonyLIV"
        href="/bollywood-series"
        linkLabel="All Bollywood Series"
        items={bollywoodSeries}
      />

      {/* 5. Hollywood Movies */}
      <MediaRowSection
        title="Hollywood Movies"
        subtitle="Blockbuster English films, franchises & critically acclaimed hits"
        href="/hollywood-movies"
        linkLabel="All Hollywood Movies"
        items={hollywoodMovies}
      />

      {/* 6. Hollywood Web Series */}
      <MediaRowSection
        title="Hollywood Web Series"
        subtitle="Top-rated global streaming series with season & episode guides"
        href="/hollywood-series"
        linkLabel="All Hollywood Series"
        items={hollywoodSeries}
      />

      {/* 7. South Indian Blockbusters */}
      <MediaRowSection
        title="South Indian Cinema"
        subtitle="Telugu, Tamil, Malayalam & Kannada hits"
        href="/south-movies"
        linkLabel="Explore South Cinema"
        items={southBlockbusters}
      />

      {/* 8. Most Anticipated Upcoming Releases */}
      <MediaRowSection
        title="Most Anticipated Upcoming Releases"
        subtitle="Upcoming Bollywood, Hollywood & South releases with release dates & cast"
        href="/upcoming"
        linkLabel="Full Release Calendar"
        items={mostAnticipatedUpcoming}
        isUpcomingRow
      />

      {/* 9. Popular Stars & Directors (Clean — NO "12 Credits" badge) */}
      {extras.popularStars.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">
              Popular Stars & Directors
            </h2>
            <Link
              href="/celebs"
              className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-400 hover:underline"
            >
              <span>All Celebrities</span>
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {extras.popularStars.map((star) => (
              <Link
                key={`star-${star.id}`}
                href={`/person/${toPersonSlug(star.name, star.id)}`}
                className="group flex flex-col items-center text-center rounded-2xl border border-white/10 bg-zinc-900/60 p-4 hover:border-amber-400/60 transition-all"
              >
                <div className="h-24 w-24 sm:h-28 sm:w-28 overflow-hidden rounded-full border-2 border-white/15 group-hover:border-amber-400 transition-colors bg-zinc-800 shadow-lg">
                  <img
                    src={`https://image.tmdb.org/t/p/w300${star.profilePath}`}
                    alt={star.name}
                    loading="lazy"
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="mt-3 space-y-1 w-full">
                  <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                    {star.name}
                  </h3>
                  <p className="text-[11px] font-semibold text-amber-400">
                    {star.roleLabel}
                  </p>
                  {star.knownFor && (
                    <p className="text-[11px] text-zinc-400 line-clamp-1">
                      {star.knownFor}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 10. Born Today (Exact IST Date) */}
      <BornTodaySection />

      {/* 11. TV & Reality Shows */}
      <MediaRowSection
        title="TV & Reality Shows"
        subtitle="Reality competitions, talk shows & popular television series"
        href="/tv-shows"
        linkLabel="All TV Shows"
        items={extras.tvShows}
      />
    </div>
  );
}
