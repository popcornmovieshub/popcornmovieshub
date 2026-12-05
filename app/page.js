import Link from 'next/link';
import { getSupabaseServer } from '../lib/supabaseServer';
import {
  classifyContentType,
  getHubCatalog,
  getReleasedTrending,
  getTodayIstIso,
  normalizeMediaCard,
} from '../lib/catalogQueries';
import BornTodaySection from '../components/BornTodaySection';
import HeroSlider from '../components/HeroSlider';

export const revalidate = 3600;

const toPersonSlug = (name, id) =>
  `${String(name || 'celebrity').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${id}`;

function parseJsonArray(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim().startsWith('[')) {
    try {
      const p = JSON.parse(raw);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  }
  return [];
}

const resolvePoster = (item) => {
  const raw = item?.poster_url || item?.poster_path;
  if (!raw) return null;
  return raw.startsWith('http') ? raw : `https://image.tmdb.org/t/p/w500${raw.startsWith('/') ? '' : '/'}${raw}`;
};

const resolveProfileImg = (path) => {
  if (!path) return null;
  return path.startsWith('http') ? path : `https://image.tmdb.org/t/p/w300${path.startsWith('/') ? '' : '/'}${path}`;
};

function formatShortDate(isoDate) {
  if (!isoDate) return 'Coming Soon';
  const d = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d);
}

const getTypeLabel = (t) => (t === 'tv_show' ? 'TV Show' : t === 'series' || t === 'tv' ? 'Web Series' : 'Movie');

async function fetchTmdbPopularPeople(limit = 6) {
  const key =
    process.env.TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY ||
    process.env.TMDB_ACCESS_TOKEN ||
    process.env.TMDB_READ_ACCESS_TOKEN ||
    '';
  if (!key) return [];
  try {
    const isBearer = String(key).length > 45;
    const url = isBearer
      ? 'https://api.themoviedb.org/3/person/popular?language=en-US&page=1'
      : `https://api.themoviedb.org/3/person/popular?language=en-US&page=1&api_key=${encodeURIComponent(key)}`;
    const res = await fetch(url, { headers: isBearer ? { Authorization: `Bearer ${key}` } : {}, next: { revalidate: 86400 } });
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.results || [])
      .filter((p) => p?.id && p?.name && p?.profile_path)
      .slice(0, limit)
      .map((p) => ({
        id: Number(p.id),
        name: p.name,
        profilePath: p.profile_path,
        roleLabel: p.known_for_department || 'Actor',
        knownFor: p.known_for?.[0]?.title || p.known_for?.[0]?.name || '',
      }));
  } catch {
    return [];
  }
}

async function getHomepageExtras() {
  const supabase = getSupabaseServer();
  const todayIst = getTodayIstIso();
  const [{ data: mediaRows }, { data: celebRows }] = await Promise.all([
    supabase.from('media_items').select('*').limit(300),
    supabase.from('celebrities').select('*').limit(40),
  ]);

  const rows = Array.isArray(mediaRows) ? mediaRows : [];
  const tvShows = rows
    .filter((row) => row?.slug && (row?.title || row?.name) && classifyContentType(row) === 'tv_show')
    .map((row) => normalizeMediaCard(row, todayIst))
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 6);

  const starMap = new Map();
  for (const c of Array.isArray(celebRows) ? celebRows : []) {
    const pid = Number(c.tmdb_id || c.person_id || c.id);
    const cname = c.name || c.full_name || c.title;
    const img = c.profile_path || c.profile_url || c.image_url || c.image;
    if (pid && cname && img) {
      starMap.set(pid, { id: pid, name: cname, profilePath: img, roleLabel: c.known_for_department || 'Celebrity', knownFor: c.known_for || '', score: Number(c.popularity || 50) });
    }
  }

  for (const row of rows) {
    const w = Number(row.popularity || row.vote_count || 1);
    const people = [
      ...parseJsonArray(row.cast_data || row.cast).slice(0, 6).map((p) => ({ ...p, role: 'Actor' })),
      ...parseJsonArray(row.crew_data || row.crew).filter((c) => c?.job === 'Director').slice(0, 2).map((p) => ({ ...p, role: 'Director' })),
    ];
    for (const p of people) {
      const pid = Number(p?.id || p?.person_id);
      const pname = p?.name || p?.full_name;
      const img = p?.profile_path || p?.profile_url;
      if (!pid || !pname || !img) continue;
      const ex = starMap.get(pid);
      if (ex) ex.score += w;
      else starMap.set(pid, { id: pid, name: pname, profilePath: img, roleLabel: p.role, knownFor: row.title || row.name || '', score: w });
    }
  }

  const popularStars = Array.from(starMap.values()).sort((a, b) => b.score - a.score).slice(0, 6);
  if (popularStars.length < 6) {
    for (const fs of await fetchTmdbPopularPeople(6)) {
      if (popularStars.length >= 6) break;
      if (!popularStars.some((s) => s.id === fs.id)) popularStars.push(fs);
    }
  }
  return { tvShows, popularStars };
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
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {items.slice(0, 6).map((item) => {
          const poster = resolvePoster(item);
          return (
            <Link key={item.id} href={`/title/${item.slug}`} className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900/70 hover:border-amber-400/60 transition-all">
              <div className="relative aspect-[2/3] overflow-hidden bg-zinc-800">
                {poster ? (
                  <img src={poster} alt={item.title} loading="lazy" className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs text-zinc-500">{item.title}</div>
                )}
                {isUpcomingRow || item.isUpcoming ? (
                  <span className="absolute top-2 right-2 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-black shadow">{formatShortDate(item.release_date)}</span>
                ) : (
                  item.displayRating && (
                    <span className="absolute top-2 right-2 rounded-md bg-black/85 px-2 py-0.5 text-xs font-bold text-amber-400">&#9733; {item.displayRating.toFixed(1)}</span>
                  )
                )}
              </div>
              <div className="p-3 space-y-1">
                <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">{item.title}</h3>
                <p className="text-[11px] text-zinc-400 line-clamp-1">{item.release_year || 'TBA'} &bull; {getTypeLabel(item.media_type)}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default async function HomePage() {
  const [trendingReleased, bMovies, bSeries, hMovies, hSeries, southAll, upcomingAll, extras] = await Promise.all([
    getReleasedTrending(12),
    getHubCatalog({ industry: 'bollywood', mediaType: 'movie' }),
    getHubCatalog({ industry: 'bollywood', mediaType: 'series' }),
    getHubCatalog({ industry: 'hollywood', mediaType: 'movie' }),
    getHubCatalog({ industry: 'hollywood', mediaType: 'series' }),
    getHubCatalog({ industry: 'south', mediaType: 'scripted' }),
    getHubCatalog({ industry: 'all', mediaType: 'scripted', upcomingOnly: true }),
    getHomepageExtras(),
  ]);

  const bollywoodMovies = bMovies.filter((i) => !i.isUpcoming).slice(0, 6);
  const bollywoodSeries = bSeries.filter((i) => !i.isUpcoming).slice(0, 6);
  const hollywoodMovies = hMovies.filter((i) => !i.isUpcoming).slice(0, 6);
  const hollywoodSeries = hSeries.filter((i) => !i.isUpcoming).slice(0, 6);
  const southBlockbusters = southAll.filter((i) => !i.isUpcoming).slice(0, 6);
  const mostAnticipatedUpcoming = [...upcomingAll]
    .sort((a, b) => (b.poster_url || b.poster_path ? 1 : 0) - (a.poster_url || a.poster_path ? 1 : 0) || b.popularity - a.popularity)
    .slice(0, 6);

  const sliderItems = trendingReleased.length > 0 ? trendingReleased.slice(0, 6) : [...bollywoodMovies, ...hollywoodMovies].slice(0, 6);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8 pb-16 space-y-12">
      <HeroSlider slides={sliderItems} />
      <MediaRowSection title="Trending Now" subtitle="Released movies & web series trending with audiences right now" href="/browse" linkLabel="Browse All" items={trendingReleased.slice(0, 6)} />
      <MediaRowSection title="Bollywood Movies" subtitle="Latest & popular Hindi cinema with verified ratings and streaming info" href="/bollywood-movies" linkLabel="All Bollywood Movies" items={bollywoodMovies} />
      <MediaRowSection title="Bollywood Web Series" subtitle="Top Hindi OTT series across Netflix, Prime Video, JioHotstar, Zee5 & SonyLIV" href="/bollywood-series" linkLabel="All Bollywood Series" items={bollywoodSeries} />
      <MediaRowSection title="Hollywood Movies" subtitle="Blockbuster English films, franchises & critically acclaimed hits" href="/hollywood-movies" linkLabel="All Hollywood Movies" items={hollywoodMovies} />
      <MediaRowSection title="Hollywood Web Series" subtitle="Top-rated global streaming series with season & episode guides" href="/hollywood-series" linkLabel="All Hollywood Series" items={hollywoodSeries} />
      <MediaRowSection title="South Indian Cinema" subtitle="Telugu, Tamil, Malayalam & Kannada hits" href="/south-movies" linkLabel="Explore South Cinema" items={southBlockbusters} />
      <MediaRowSection title="Most Anticipated Upcoming Releases" subtitle="Upcoming Bollywood, Hollywood & South releases with release dates & cast" href="/upcoming" linkLabel="Full Release Calendar" items={mostAnticipatedUpcoming} isUpcomingRow />

      {extras.popularStars.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white border-l-4 border-amber-400 pl-3">Popular Celebrities</h2>
            <Link href="/celebs" className="text-xs font-extrabold text-amber-400 hover:underline">All Celebrities &rarr;</Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {extras.popularStars.map((star) => {
              const avatar = resolveProfileImg(star.profilePath);
              return (
                <Link key={`star-${star.id}`} href={`/person/${toPersonSlug(star.name, star.id)}`} className="group flex flex-col items-center text-center rounded-2xl border border-white/10 bg-zinc-900/60 p-4 hover:border-amber-400/60 transition-all">
                  <div className="h-24 w-24 sm:h-28 sm:w-28 overflow-hidden rounded-full border-2 border-white/15 group-hover:border-amber-400 transition-colors bg-zinc-800 shadow-lg">
                    {avatar && <img src={avatar} alt={star.name} loading="lazy" className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />}
                  </div>
                  <div className="mt-3 space-y-1 w-full">
                    <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">{star.name}</h3>
                    <p className="text-[11px] font-semibold text-amber-400">{star.roleLabel}</p>
                    {star.knownFor && <p className="text-[11px] text-zinc-400 line-clamp-1">{star.knownFor}</p>}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <BornTodaySection />
      <MediaRowSection title="TV & Reality Shows" subtitle="Daily TV serials, reality competitions & talk shows" href="/tv-shows" linkLabel="All TV Shows" items={extras.tvShows} />
    </div>
  );
}
