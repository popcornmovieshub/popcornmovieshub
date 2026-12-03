import { getSupabaseServer } from '../../lib/supabaseServer';
import MediaCard from '../../components/MediaCard';

export const metadata = {
  title: 'Awards Central, Oscars & Best of 2026',
  description:
    'Explore Oscar winners, award-nominated films, critically acclaimed web series, and the Best of 2026 on PopcornMoviesHub.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/awards' },
  robots: { index: true, follow: true },
};

export default async function AwardsPage() {
  const supabase = getSupabaseServer();

  const [{ data: awardWinners }, { data: best2026 }] = await Promise.all([
    supabase
      .from('media_items')
      .select('*')
      .not('awards', 'is', null)
      .neq('awards', 'N/A')
      .order('imdb_rating', { ascending: false, nullsFirst: false })
      .limit(20),
    supabase
      .from('media_items')
      .select('*')
      .eq('release_year', 2026)
      .order('imdb_rating', { ascending: false, nullsFirst: false })
      .limit(20),
  ]);

  const winnersList = awardWinners || [];
  const yearList = best2026 || [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-12">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
          Awards Central, Oscars &amp; Best of 2026
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400">
          Critically acclaimed movies and series with major wins, nominations, and top audience scores.
        </p>
      </div>

      {/* Award Winners & Nominees */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
          🏆 Award Winners &amp; Nominated Titles
        </h2>
        {winnersList.length === 0 ? (
          <p className="text-sm text-zinc-400">
            Award records are updated automatically during daily sync.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {winnersList.map((item) => (
              <div key={item.id} className="space-y-1.5">
                <MediaCard item={item} />
                {item.awards && (
                  <p className="rounded-lg bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 text-[11px] text-amber-300 line-clamp-2">
                    🏆 {item.awards}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Best of 2026 */}
      <section id="best-2026" className="space-y-4">
        <h2 className="text-xl font-extrabold text-white border-l-4 border-amber-400 pl-3">
          ⭐ Best of 2026
        </h2>
        {yearList.length === 0 ? (
          <p className="text-sm text-zinc-400">No 2026 titles indexed yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {yearList.map((item, idx) => (
              <MediaCard key={item.id} item={item} rank={idx + 1} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
