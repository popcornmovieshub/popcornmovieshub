import Link from 'next/link';
import { getSupabaseServer } from '../../lib/supabaseServer';
import MediaCard from '../../components/MediaCard';

export const metadata = {
  title: 'Web Series & TV Shows — Top Rated, Streaming & Popular',
  description:
    'Discover top-rated web series and TV shows, complete seasons and episodes guide, trailers, and OTT streaming platforms.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/series' },
  robots: { index: true, follow: true },
};

const FILTERS = [
  { key: 'all', label: 'All Web Series' },
  { key: 'popular', label: 'Most Popular' },
  { key: 'top-rated', label: 'Top 250 TV Shows' },
  { key: 'streaming', label: "What's on Streaming" },
];

export default async function SeriesPage({ searchParams }) {
  const params = (await searchParams) || {};
  const filter = params.filter || 'all';
  const supabase = getSupabaseServer();

  let query = supabase
    .from('media_items')
    .select('*')
    .eq('media_type', 'tv')
    .limit(40);

  if (filter === 'top-rated') {
    query = query.order('imdb_rating', { ascending: false, nullsFirst: false });
  } else if (filter === 'popular' || filter === 'streaming') {
    query = query.order('popularity', { ascending: false, nullsFirst: false });
  } else {
    query = query.order('created_at', { ascending: false });
  }

  const { data: series } = await query;
  const list = series || [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
          Web Series &amp; TV Shows
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400">
          Browse trending Indian and international web series with seasons, episodes, and OTT details.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === 'all' ? '/series' : `/series?filter=${f.key}`}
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

      {list.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-10 text-center text-sm text-zinc-400">
          No web series found yet. Check back soon!
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {list.map((item, idx) => (
            <MediaCard
              key={item.id}
              item={item}
              rank={filter === 'top-rated' ? idx + 1 : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
