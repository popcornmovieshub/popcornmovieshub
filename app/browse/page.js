import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import MediaCard from '../../components/MediaCard';

export const dynamic = 'force-dynamic';

function buildBrowseUrl({ q, type, lang, sort, page }) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (type) params.set('type', type);
  if (lang) params.set('lang', lang);
  if (sort && sort !== 'recent') params.set('sort', sort);
  if (page && page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `/browse?${qs}` : '/browse';
}

export async function generateMetadata({ searchParams }) {
  const sp = await Promise.resolve(searchParams);
  const q = (sp?.q || '').trim();
  const type = sp?.type || '';
  const lang = sp?.lang || '';
  const page = Math.max(1, parseInt(sp?.page || '1', 10) || 1);

  const baseUrl = 'https://popcornmovieshub.vercel.app';
  const canonicalPath = buildBrowseUrl({
    type: type === 'movie' || type === 'tv' ? type : '',
    lang: lang === 'indian' ? 'indian' : '',
    page: q ? 1 : page,
  });

  let pageTitle = 'Browse & Search Movies and Web Series';
  if (q) {
    pageTitle = `Search Results for "${q}"`;
  } else if (lang === 'indian') {
    pageTitle = 'Bollywood & South Indian Hits — Movies & Web Series';
  } else if (type === 'tv') {
    pageTitle = 'All Web Series — Ratings, Cast & Trailers';
  } else if (type === 'movie') {
    pageTitle = 'All Movies — Ratings, Cast & Trailers';
  }

  return {
    title: pageTitle,
    description:
      'Search and filter Bollywood, South Indian, and Hollywood movies & web series with IMDb ratings, OTT platforms, and official trailers.',
    alternates: {
      canonical: `${baseUrl}${canonicalPath}`,
    },
    robots: q
      ? { index: false, follow: true }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            'max-image-preview': 'large',
            'max-snippet': -1,
            'max-video-preview': -1,
          },
        },
  };
}

export default async function BrowsePage({ searchParams }) {
  const sp = await Promise.resolve(searchParams);
  const q = (sp?.q || '').trim();
  const type = sp?.type || '';
  const lang = sp?.lang || '';
  const sort = sp?.sort || 'recent';
  const page = Math.max(1, parseInt(sp?.page || '1', 10) || 1);

  const pageSize = 48;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('media_items')
    .select('*', { count: 'exact' });

  if (q) {
    query = query.ilike('title', `%${q}%`);
  }
  if (type === 'movie' || type === 'tv') {
    query = query.eq('media_type', type);
  }
  if (lang === 'indian') {
    query = query.in('original_language', ['hi', 'ta', 'te', 'ml', 'kn', 'pa']);
  }

  if (sort === 'popular') {
    query = query.order('popularity', { ascending: false });
  } else if (sort === 'rating') {
    query = query.order('tmdb_rating', { ascending: false });
  } else {
    query = query.order('id', { ascending: false });
  }

  const { data: items, count } = await query.range(from, to);
  const totalCount = count || 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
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
            Showing {items?.length || 0} of {totalCount} titles (Page {page} of {totalPages})
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link
            href={buildBrowseUrl({ q, sort })}
            className={`rounded-lg px-3 py-1.5 border ${
              !type && !lang
                ? 'bg-amber-500 text-black border-amber-500'
                : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
            }`}
          >
            All
          </Link>
          <Link
            href={buildBrowseUrl({ q, type: 'movie', sort })}
            className={`rounded-lg px-3 py-1.5 border ${
              type === 'movie'
                ? 'bg-amber-500 text-black border-amber-500'
                : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
            }`}
          >
            Movies
          </Link>
          <Link
            href={buildBrowseUrl({ q, type: 'tv', sort })}
            className={`rounded-lg px-3 py-1.5 border ${
              type === 'tv'
                ? 'bg-amber-500 text-black border-amber-500'
                : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
            }`}
          >
            Web Series
          </Link>
          <Link
            href={buildBrowseUrl({ q, lang: 'indian', sort })}
            className={`rounded-lg px-3 py-1.5 border ${
              lang === 'indian'
                ? 'bg-amber-500 text-black border-amber-500'
                : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
            }`}
          >
            Indian Hits
          </Link>

          <span className="border-l border-zinc-800 mx-1" />

          <Link
            href={buildBrowseUrl({ q, type, lang, sort: 'recent' })}
            className={`rounded-lg px-3 py-1.5 border ${
              sort === 'recent'
                ? 'bg-zinc-100 text-black border-zinc-100'
                : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
            }`}
          >
            Recently Added
          </Link>
          <Link
            href={buildBrowseUrl({ q, type, lang, sort: 'popular' })}
            className={`rounded-lg px-3 py-1.5 border ${
              sort === 'popular'
                ? 'bg-zinc-100 text-black border-zinc-100'
                : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
            }`}
          >
            Most Popular
          </Link>
          <Link
            href={buildBrowseUrl({ q, type, lang, sort: 'rating' })}
            className={`rounded-lg px-3 py-1.5 border ${
              sort === 'rating'
                ? 'bg-zinc-100 text-black border-zinc-100'
                : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
            }`}
          >
            Top Rated
          </Link>
        </div>
      </div>

      {items && items.length > 0 ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {items.map((item) => (
              <MediaCard key={item.id} item={item} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-6">
              {page > 1 && (
                <Link
                  href={buildBrowseUrl({ q, type, lang, sort, page: page - 1 })}
                  className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:border-amber-500"
                >
                  ← Previous
                </Link>
              )}
              <span className="text-xs text-zinc-400">
                Page {page} of {totalPages}
              </span>
              {page < totalPages && (
                <Link
                  href={buildBrowseUrl({ q, type, lang, sort, page: page + 1 })}
                  className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-black hover:bg-amber-400"
                >
                  Next →
                </Link>
              )}
            </div>
          )}
        </>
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
