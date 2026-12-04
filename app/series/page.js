import { getSupabaseServer } from '../../lib/supabaseServer';
import CatalogHub from '../../components/CatalogHub';

export const revalidate = 3600;

const REALITY_KEYWORDS = ['reality', 'talk', 'news', 'game show', 'soap'];

function isSeriesOrTvRow(item) {
  const t = String(item?.media_type || '').toLowerCase().trim();
  const hasSeasons =
    Number(item?.seasons_count || 0) > 0 ||
    (Array.isArray(item?.seasons_data) && item.seasons_data.length > 0);
  return (
    hasSeasons ||
    t === 'tv' ||
    t === 'series' ||
    t === 'web_series' ||
    t === 'web series' ||
    t === 'tv_series' ||
    t === 'show'
  );
}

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
    .select('*')
    .order('popularity', { ascending: false, nullsFirst: false })
    .limit(1000);

  const scriptedSeriesOnly = (rows || [])
    .filter((item) => isSeriesOrTvRow(item) && !isRealityOrTalkShow(item.genres))
    .map((item) => ({
      ...item,
      release_year:
        item.release_year ||
        (item.release_date ? Number(String(item.release_date).slice(0, 4)) : null),
      imdb_rating: item.imdb_rating || item.tmdb_rating || item.vote_average || item.rating || null,
    }));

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
