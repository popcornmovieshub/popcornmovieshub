import Link from 'next/link';
import { getSupabaseServer } from '../../lib/supabaseServer';
import MediaCard from '../../components/MediaCard';

export const metadata = {
  title: 'Indian Hits — Bollywood, Telugu, Tamil, Malayalam & Kannada Cinema',
  description:
    'Explore top Bollywood (Hindi), Telugu, Tamil, Malayalam, and Kannada movies and Indian web series with ratings, box office, and OTT platforms.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/indian-hits' },
  robots: { index: true, follow: true },
};

const LANG_TABS = [
  { key: 'all', label: 'All Indian Hits' },
  { key: 'hi', label: 'Bollywood (Hindi)' },
  { key: 'te', label: 'Telugu' },
  { key: 'ta', label: 'Tamil' },
  { key: 'south', label: 'Malayalam & Kannada' },
];

export default async function IndianHitsPage({ searchParams }) {
  const params = (await searchParams) || {};
  const lang = params.lang || 'all';
  const supabase = getSupabaseServer();

  let query = supabase
    .from('media_items')
    .select('*')
    .order('popularity', { ascending: false, nullsFirst: false })
    .limit(40);

  if (lang === 'hi') {
    query = query.eq('original_language', 'hi');
  } else if (lang === 'te') {
    query = query.eq('original_language', 'te');
  } else if (lang === 'ta') {
    query = query.eq('original_language', 'ta');
  } else if (lang === 'south') {
    query = query.in('original_language', ['ml', 'kn']);
  } else {
    query = query.in('original_language', ['hi', 'te', 'ta', 'ml', 'kn', 'mr', 'pa', 'bn']);
  }

  const { data: items } = await query;
  const list = items || [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
          India Movie &amp; Series Spotlight
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400">
          Blockbusters and trending releases from Bollywood, Tollywood, Kollywood, and Indian OTT platforms.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {LANG_TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key === 'all' ? '/indian-hits' : `/indian-hits?lang=${t.key}`}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
              lang === t.key
                ? 'bg-amber-400 text-black'
                : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-10 text-center text-sm text-zinc-400">
          No titles found for this language filter yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {list.map((item) => (
            <MediaCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
