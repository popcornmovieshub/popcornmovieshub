import Link from 'next/link';
import { getSupabaseServer } from '../../lib/supabaseServer';
import MediaCard from '../../components/MediaCard';

export const metadata = {
  title: 'What to Watch & Latest Trailers — OTT Streaming Guide',
  description:
    'Watch the latest official movie and web series trailers and find out what to stream next on Netflix, Prime Video, JioHotstar, and theatres.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/watch' },
  robots: { index: true, follow: true },
};

export default async function WatchPage() {
  const supabase = getSupabaseServer();

  const { data: items } = await supabase
    .from('media_items')
    .select('*')
    .order('popularity', { ascending: false, nullsFirst: false })
    .limit(30);

  const list = items || [];
  const withTrailers = list.filter((m) => m.trailer_key || (Array.isArray(m.videos_data) && m.videos_data.length > 0)).slice(0, 6);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-12">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
          What to Watch &amp; Latest Trailers
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400">
          Handpicked high-rated movies, trending OTT shows, and official trailers.
        </p>
      </div>

      {/* Latest Trailers Section */}
      {withTrailers.length > 0 && (
        <section id="trailers" className="space-y-4">
          <h2 className="text-xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
            Latest Official Trailers
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {withTrailers.map((m) => {
              const ytKey = m.trailer_key || m.videos_data?.[0]?.key;
              if (!ytKey) return null;
              return (
                <div
                  key={m.id}
                  className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/80"
                >
                  <div className="aspect-video w-full bg-black">
                    <iframe
                      src={`https://www.youtube.com/embed/${ytKey}`}
                      title={`${m.title} Trailer`}
                      loading="lazy"
                      allowFullScreen
                      className="h-full w-full"
                    />
                  </div>
                  <div className="p-4 flex items-center justify-between gap-2">
                    <div>
                      <Link
                        href={`/title/${m.slug}`}
                        className="text-sm font-bold text-white hover:text-amber-400 line-clamp-1"
                      >
                        {m.title}
                      </Link>
                      <p className="text-xs text-zinc-400">
                        {m.release_year || ''} • ★ {m.imdb_rating || m.tmdb_rating || 'NR'}
                      </p>
                    </div>
                    <Link
                      href={`/title/${m.slug}`}
                      className="shrink-0 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-black"
                    >
                      Details
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Top Recommendations */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
          Top Picks to Watch Now
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {list.slice(0, 20).map((item) => (
            <MediaCard key={item.id} item={item} />
          ))}
        </div>
      </section>
    </div>
  );
}
