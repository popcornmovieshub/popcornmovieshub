import { getSupabaseServer } from '../../lib/supabaseServer';
import CatalogHub from '../../components/CatalogHub';

export const revalidate = 3600;

const REALITY_KEYWORDS = ['reality', 'talk', 'news', 'game show', 'soap'];

function isRealityOrTalkShow(genresRaw) {
  const list = Array.isArray(genresRaw)
    ? genresRaw.map((g) => (typeof g === 'string' ? g : g?.name || ''))
    : typeof genresRaw === 'string'
    ? genresRaw.split(',')
    : [];
  return list.some((g) => REALITY_KEYWORDS.some((kw) => g.toLowerCase().includes(kw)));
}

export const metadata = {
  title: 'Web Series 2026, 2025 & Top Streaming Shows — Sci-Fi, Horror, Thriller & Comedy | PopcornMoviesHub',
  description:
    'Discover 2026 and 2025 scripted web series on Netflix, Prime Video, and JioHotstar across Science Fiction, Horror, Thriller, Crime, and Comedy.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/series' },
  robots: { index: true, follow: true },
};

export default async function WebSeriesPage({ searchParams }) {
  const resolvedParams = (await searchParams) || {};
  const supabase = getSupabaseServer();

  const { data: rows } = await supabase
    .from('media_items')
    .select(
      'id, title, slug, poster_url, poster_path, release_year, release_date, imdb_rating, tmdb_rating, genres, original_language, media_type, popularity, revenue'
    )
    .in('media_type', ['tv', 'series'])
    .order('popularity', { ascending: false, nullsFirst: false })
    .limit(600);

  const scriptedSeriesOnly = (rows || []).filter((item) => !isRealityOrTalkShow(item.genres));

  return (
    <CatalogHub
      heading="Web Series — Scripted Shows by Year & Genre"
      subtitle="Binge-worthy scripted web series from Netflix, Prime Video, JioHotstar, and global streaming platforms — sorted by release year and genre."
      badgeLabel="Web Series"
      items={scriptedSeriesOnly}
      initialYear={resolvedParams.year || 'all'}
      initialGenre={resolvedParams.genre || 'All Genres'}
      initialLang={resolvedParams.lang || 'all'}
      initialSort={resolvedParams.sort || 'trending'}
    />
  );
}
