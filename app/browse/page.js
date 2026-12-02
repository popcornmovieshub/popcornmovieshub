import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import MediaCard from '../../components/MediaCard';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Browse & Search Movies and Web Series',
  description: 'Search and filter Bollywood, South Indian, and Hollywood movies & web series.',
};

export default async function BrowsePage({ searchParams }) {
  const sp = await Promise.resolve(searchParams);
  const q = (sp?.q || '').trim();
  const type = sp?.type || '';
  const lang = sp?.lang || '';

  let query = supabase
    .from('media_items')
    .select('*')
    .order('popularity', { ascending: false })
    .limit(36);

  if (q) {
    query = query.ilike('title', `%${q}%`);
  }
  if (type === 'movie' || type === 'tv') {
    query = query.eq('media_type', type);
  }
  if (lang === 'indian') {
    query = query.in('original_language', ['hi', 'ta', 'te', 'ml', 'kn', 'pa']);
  }

  const { data: items } = await query;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            {q
              ? `Search Results for "${q}"`
              : lang === 'indian'
                ? 'Bollywood & South Indian Hits'
                : type === 'tv'
                  ? 'All Web Series'
                  : type === 'movie'
                    ? 'All Movies'
                    : 'Explore Movies & Web Series'}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Showing {items?.length || 0} titles
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link
            href="/browse"
            className={`rounded-lg px-3 py-1.5 border ${
              !type && !lang
                ? 'bg-amber-500 text-black border-amber-500'
                : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
            }`}
          >
            All
          </Link>
          <Link
            href="/browse?type=movie"
            className={`rounded-lg px-3 py-1.5 border ${
              type === 'movie'
                ? 'bg-amber-500 text-black border-amber-500'
                : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
            }`}
          >
            Movies
          </Link>
          <Link
            href="/browse?type=tv"
            className={`rounded-lg px-3 py-1.5 border ${
              type === 'tv'
                ? 'bg-amber-500 text-black border-amber-500'
                : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
            }`}
          >
            Web Series
          </Link>
          <Link
            href="/browse?lang=indian"
            className={`rounded-lg px-3 py-1.5 border ${
              lang === 'indian'
                ? 'bg-amber-500 text-black border-amber-500'
                : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
            }`}
          >
            Indian Hits
          </Link>
        </div>
      </div>

      {items && items.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {items.map((item) => (
            <MediaCard key={item.id} item={item} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-10 text-center space-y-3">
          <p className="text-base font-semibold text-white">No matching titles found.</p>
          <p className="text-sm text-zinc-400">
            Try searching another keyword or browse our full catalog.
          </p>
          <Link
            href="/browse"
            className="inline-block rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-black"
          >
            Reset Filters
          </Link>
        </div>
      )}
    </div>
  );
}
