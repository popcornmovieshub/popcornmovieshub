import Link from 'next/link';
import { getSupabaseServer } from '../../lib/supabaseServer';
import MediaCard from '../../components/MediaCard';

export const metadata = {
  title: 'Movies — Latest 2026 Releases, Top Rated, Box Office & Year-Wise Archive',
  description:
    'Browse latest 2026 & 2025 movies, top-rated films, box office hits, and year-wise movie archive with trailers and ratings.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/movies' },
  robots: { index: true, follow: true },
};

const FILTERS = [
  { key: 'all', label: 'Latest Releases' },
  { key: 'popular', label: 'Most Popular' },
  { key: 'top-rated', label: 'Top Rated' },
  { key: 'box-office', label: 'Top Box Office' },
  { key: 'upcoming', label: 'Release Calendar' },
];

const YEARS = ['all', '2026', '2025', '2024', '2023', 'older'];

export default async function MoviesPage({ searchParams }) {
  const params = (await searchParams) || {};
  const filter = params.filter || 'all';
  const year = params.year || 'all';
  const supabase = getSupabaseServer();

  let query = supabase
    .from('media_items')
    .select('*')
    .eq('media_type', 'movie')
    .limit(45);

  if (year !== 'all') {
    if (year === 'older') {
      query = query.lte('release_year', 2022);
    } else {
      query = query.eq('release_year', Number(year));
    }
  }

  if (filter === 'top-rated') {
    query = query.order('imdb_rating', { ascending: false, nullsFirst: false });
  } else if (filter === 'box-office') {
    query = query
      .order('revenue', { ascending: false, nullsFirst: false })
      .order('popularity', { ascending: false, nullsFirst: false });
  } else if (filter === 'upcoming') {
    const today = new Date().toISOString().slice(0, 10);
    query = query.gte('release_date', today).order('release_date', { ascending: true });
  } else if (filter === 'popular') {
    query = query.order('popularity', { ascending: false, nullsFirst: false });
  } else {
    query = query
      .order('release_year', { ascending: false, nullsFirst: false })
      .order('popularity', { ascending: false, nullsFirst: false });
  }

  const { data: movies } = await query;
  const list = movies || [];

  function buildUrl(nextFilter, nextYear) {
    const sp = new URLSearchParams();
    if (nextFilter && nextFilter !== 'all') sp.set('filter', nextFilter);
    if (nextYear && nextYear !== 'all') sp.set('year', nextYear);
    const qs = sp.toString();
    return qs ? `/movies?${qs}` : '/movies';
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Explore Movies</h1>
        <p className="text-xs sm:text-sm text-zinc-400">
          Newest releases, box office winners, and year-wise movie archive.
        </p>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={buildUrl(f.key, year)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
              filter === f.key
                ? 'bg-amber-400 text-black'
                : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
            }`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {/* Year-Wise Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 border-y border-zinc-800/80 py-3">
        <span className="text-xs font-bold uppercase tracking-wider text-zinc-400 mr-1">
          By Year:
        </span>
        {YEARS.map((y) => (
          <Link
            key={y}
            href={buildUrl(filter, y)}
            className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
              year === y
                ? 'bg-zinc-100 text-black'
                : 'bg-zinc-900 text-zinc-300 border border-zinc-800 hover:border-amber-400'
            }`}
          >
            {y === 'all' ? 'All Years' : y === 'older' ? '2022 & Older' : y}
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-10 text-center text-sm text-zinc-400">
          No movies found for this year/filter yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {list.map((item, idx) => (
            <MediaCard
              key={item.id}
              item={item}
              rank={filter === 'top-rated' || filter === 'box-office' ? idx + 1 : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
