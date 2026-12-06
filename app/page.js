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
import PopularCelebritiesSection from '../components/PopularCelebritiesSection';

export const revalidate = 3600;

const SOUTH_LANGS = new Set(['te', 'ta', 'ml', 'kn']);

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

function formatShortDate(isoDate) {
  if (!isoDate) return 'Coming Soon';
  const d = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d);
}

const getTypeLabel = (t) =>
  t === 'tv_show' ? 'TV Show' : t === 'series' || t === 'tv' ? 'Web Series' : 'Movie';

function detectRowIndustry(row) {
  const ind = String(row?.industry || '').toLowerCase();
  const lang = String(row?.original_language || row?.language || '').toLowerCase();
  if (ind.includes('bollywood') || lang === 'hi') return 'bollywood';
  if (ind.includes('south') || SOUTH_LANGS.has(lang)) return 'south';
  if (ind.includes('hollywood') || lang === 'en') return 'hollywood';
  return 'other';
}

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
  const { data: mediaRows } = await supabase.from('media_items').select('*').limit(350);

  const rows = Array.isArray(mediaRows) ? mediaRows : [];
  const tvShows = rows
    .filter((row) => row?.slug && (row?.title || row?.name) && classifyContentType(row) === 'tv_show')
    .map((row) => normalizeMediaCard(row, todayIst))
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 6);

  const buckets = {
    bollywood: new Map(),
    south: new Map(),
    hollywood: new Map(),
  };

  for (const row of rows) {
    const bucketKey = detectRowIndustry(row);
    if (!buckets[bucketKey]) continue;
    const targetMap = buckets[bucketKey];
    const w = Number(row.popularity || row.vote_count || 1);

    const people = [
      ...parseJsonArray(row.cast_data || row.cast).slice(0, 5).map((p) => ({ ...p, role: 'Actor' })),
      ...parseJsonArray(row.crew_data || row.crew)
        .filter((c) => c?.job === 'Director')
        .slice(0, 1)
        .map((p) => ({ ...p, role: 'Director' })),
    ];

    for (const p of people) {
      const pid = Number(p?.id || p?.person_id);
      const pname = p?.name || p?.full_name;
      const img = p?.profile_path || p?.profile_url;
      if (!pid || !pname || !img) continue;
      const ex = targetMap.get(pid);
      if (ex) {
        ex.score += w;
      } else {
        targetMap.set(pid, {
          id: pid,
          name: pname,
          profilePath: img,
          roleLabel: p.role,
          knownFor: row.title || row.name || '',
          score: w,
        });
      }
    }
  }

  const bollywoodStars = Array.from(buckets.bollywood.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
  const southStars = Array.from(buckets.south.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
  const hollywoodStars = Array.from(buckets.hollywood.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  if (hollywoodStars.length < 6) {
    for (const fs of await fetchTmdbPopularPeople(6)) {
      if (hollywoodStars.length >= 6) break;
      if (!hollywoodStars.some((s) => s.id === fs.id)) hollywoodStars.push(fs);
    }
  }

  // Balanced "All" mix: 2 Bollywood + 2 South + 2 Hollywood
  const allMix = [];
  const seenAll = new Set();
  for (let i = 0; i < 6; i++) {
    for (const group of [bollywoodStars, southStars, hollywoodStars]) {
      const star = group[i];
      if (star && !seenAll.has(star.id) && allMix.length < 6) {
        seenAll.add(star.id);
        allMix.push(star);
      }
    }
  }

  return {
    tvShows,
    starsByIndustry: {
      all: allMix,
      bollywood: bollywoodStars,
      south: southStars,
      hollywood: hollywoodStars,
    },
  };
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

        <PopularCelebritiesSection starsByIndustry={extras.starsByIndustry} />

        <BornTodaySection />
        <MediaRowSection title="TV & Reality Shows" subtitle="Daily TV serials, reality competitions & talk shows" href="/tv-shows" linkLabel="All TV Shows" items={extras.tvShows} />
      </div>
    </div>
  );
}
