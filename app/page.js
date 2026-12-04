import BornTodaySection from '../components/BornTodaySection';

import Link from 'next/link';
import { getSupabaseServer } from '../lib/supabaseServer';
import MediaCard from '../components/MediaCard';
import HeroSlider from '../components/HeroSlider';

export const revalidate = 3600;

export const metadata = {
  title: 'PopcornMoviesHub — IMDb Ratings, Official Trailers, Box Office & OTT Guide',
  description:
    'Discover top-rated Bollywood, South Indian, and Hollywood movies & web series with official trailers, box office collections, cast profiles, and OTT streaming links.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app' },
  robots: { index: true, follow: true },
};

function resolveImage(raw, size = 'w300') {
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

function isRealityOrSoap(item) {
  const g = String(item.genres || '').toLowerCase();
  return (
    g.includes('reality') ||
    g.includes('talk') ||
    g.includes('soap') ||
    g.includes('news')
  );
}

async function getSpotlightCelebs() {
  const apiKey = process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY;
  if (!apiKey) return [];
  try {
    const res = await fetch(
      `https://api.themoviedb.org/3/person/popular?api_key=${apiKey}&page=1`,
      { next: { revalidate: 21600 } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || []).slice(0, 10);
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const supabase = getSupabaseServer();

  const [
    { data: latestPopular },
    { data: allPopular },
    { data: indianData },
    { data: seriesRaw },
    { data: recentData },
    celebs,
  ] = await Promise.all([
    supabase
      .from('media_items')
      .select('*')
      .gte('release_year', 2024)
      .order('popularity', { ascending: false, nullsFirst: false })
      .limit(20),
    supabase
      .from('media_items')
      .select('*')
      .order('popularity', { ascending: false, nullsFirst: false })
      .limit(20),
    supabase
      .from('media_items')
      .select('*')
      .in('original_language', ['hi', 'te', 'ta', 'ml', 'kn'])
      .order('release_year', { ascending: false, nullsFirst: false })
      .order('popularity', { ascending: false, nullsFirst: false })
      .limit(10),
    supabase
      .from('media_items')
      .select('*')
      .eq('media_type', 'tv')
      .order('release_year', { ascending: false, nullsFirst: false })
      .order('popularity', { ascending: false, nullsFirst: false })
      .limit(25),
    supabase
      .from('media_items')
      .select('*')
      .order('release_year', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(10),
    getSpotlightCelebs(),
  ]);

  const cleanLatest = (latestPopular || []).filter((item) => !isRealityOrSoap(item));
  const cleanFallback = (allPopular || []).filter((item) => !isRealityOrSoap(item));
  const top10 = (cleanLatest.length >= 6 ? cleanLatest : cleanFallback).slice(0, 10);

  const heroSlides = top10.slice(0, 6);
  const upNext = top10.slice(1, 4);
  const webSeriesOnly = (seriesRaw || []).filter((item) => !isRealityOrSoap(item)).slice(0, 10);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8 space-y-12">
      {/* Interactive Hero Slider + Up Next Sidebar */}
      {heroSlides.length > 0 && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <HeroSlider slides={heroSlides} />

          <div className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-5 flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-amber-400">Up Next</h2>
              <Link href="/watch" className="text-xs font-semibold text-zinc-400 hover:text-white">
                Browse trailers →
              </Link>
            </div>

            <div className="space-y-3.5">
              {upNext.map((item) => {
                const thumb = resolveImage(item.poster_url || item.poster_path, 'w300');
                return (
                  <Link
                    key={item.id}
                    href={`/title/${item.slug}`}
                    className="group flex items-center gap-3.5 rounded-2xl border border-zinc-800/80 bg-zinc-950/70 p-2.5 hover:border-amber-400/50 transition-colors"
                  >
                    <div className="h-20 w-14 shrink-0 overflow-hidden rounded-xl bg-zinc-800">
                      {thumb && (
                        <img
                          src={thumb}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400">
                        ▶ Watch Trailer • ★ {item.imdb_rating || item.tmdb_rating || 'NR'}
                      </span>
                      <h3 className="text-sm font-bold text-white line-clamp-1 group-hover:text-amber-400">
                        {item.title}
                      </h3>
                      <p className="text-xs text-zinc-400 line-clamp-1">
                        {item.release_year || ''} • {item.media_type === 'tv' ? 'Web Series' : 'Movie'}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>

            <Link
              href="/browse"
              className="block w-full rounded-xl border border-zinc-700 py-2.5 text-center text-xs font-bold text-zinc-200 hover:border-amber-400 hover:text-amber-400"
            >
              Explore Full Catalog
            </Link>
          </div>
        </section>
      )}

      {/* Top 10 Trending */}
      {top10.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
              Top 10 Trending Today
            </h2>
            <Link href="/movies?filter=popular" className="text-xs font-bold text-amber-400 hover:underline">
              See all →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
            {top10.map((item, idx) => (
              <MediaCard key={item.id} item={item} rank={idx + 1} />
            ))}
          </div>
        </section>
      )}

      {/* Indian Hits Spotlight */}
      {indianData && indianData.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
              India Movie &amp; Series Spotlight
            </h2>
            <Link href="/indian-hits" className="text-xs font-bold text-amber-400 hover:underline">
              Explore Indian Hits →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
            {indianData.slice(0, 10).map((item) => (
              <MediaCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}

      {/* Popular Celebs */}
      {celebs.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
              Popular Stars &amp; Directors
            </h2>
            <Link href="/celebs" className="text-xs font-bold text-amber-400 hover:underline">
              All Celebs →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5 lg:grid-cols-10">
            {celebs.map((person) => (
              <Link
                key={person.id}
                href={`/person/${toPersonSlug(person.name, person.id)}`}
                className="group flex flex-col items-center text-center"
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
                <span className="mt-2 text-xs font-bold text-zinc-200 group-hover:text-amber-400 line-clamp-1">
                  {person.name}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

<BornTodaySection />

      {/* Binge-Worthy Web Series */}
      {webSeriesOnly.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
              Binge-Worthy Web Series
            </h2>
            <Link href="/series" className="text-xs font-bold text-amber-400 hover:underline">
              All Series →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
            {webSeriesOnly.map((item) => (
              <MediaCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}

      {/* Latest Releases */}
      {recentData && recentData.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
              Latest Releases
            </h2>
            <Link href="/browse" className="text-xs font-bold text-amber-400 hover:underline">
              View All →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
            {recentData.slice(0, 10).map((item) => (
              <MediaCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
