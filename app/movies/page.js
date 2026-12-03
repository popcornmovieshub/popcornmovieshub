import Link from 'next/link';
import { getSupabaseServer } from '../../lib/supabaseServer';
import MediaCard from '../../components/MediaCard';

export const metadata = {
  title: 'Movies — Top Rated, Box Office, Popular & Release Calendar',
  description:
    'Explore top-rated movies, worldwide box office hits, upcoming release calendar, and popular films with trailers and ratings.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/movies' },
  robots: { index: true, follow: true },
};

const FILTERS = [
  { key: 'all', label: 'All Movies' },
  { key: 'popular', label: 'Most Popular' },
  { key: 'top-rated', label: 'Top Rated' },
  { key: 'box-office', label: 'Top Box Office' },
  { key: 'upcoming', label: 'Release Calendar' },
];

export default async function MoviesPage({ searchParams }) {
  const params = (await searchParams) || {};
  const filter = params.filter || 'all';
  const supabase = getSupabaseServer();

  let list = [];

  if (filter === 'box-office') {
    const { data: revMovies } = await supabase
      .from('media_items')
      .select('*')
      .eq('media_type', 'movie')
      .gt('revenue', 0)
      .order('revenue', { ascending: false })
      .limit(40);

    if (revMovies && revMovies.length > 0) {
      list = revMovies;
    } else {
      const { data: fallbackMovies } = await supabase
        .from('media_items')
        .select('*')
        .eq('media_type', 'movie')
        .order('popularity', { ascending: false, nullsFirst: false })
        .limit(40);
      list = fallbackMovies || [];
    }
  } else {
    let query = supabase
      .from('media_items')
      .select('*')
      .eq('media_type', 'movie')
      .limit(40);

    if (filter === 'top-rated') {
      query = query.order('imdb_rating', { ascending: false, nullsFirst: false });
    } else if (filter === 'upcoming') {
      const today = new Date().toISOString().slice(0, 10);
      query = query.gte('release_date', today).order('release_date', { ascending: true });
    } else if (filter === 'popular') {
      query = query.order('popularity', { ascending: false, nullsFirst: false });
    } else {
      query = query.order('created_at', { ascending: false });
    }

    const { data: movies } = await query;
    list = movies || [];
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Explore Movies</h1>
        <p className="text-xs sm:text-sm text-zinc-400">
          Verified ratings, official trailers, box office collections, and upcoming movie releases.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === 'all' ? '/movies' : `/movies?filter=${f.key}`}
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
          No movies found in this category yet. Check back soon!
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
