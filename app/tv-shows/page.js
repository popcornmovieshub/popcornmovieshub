import { getSupabaseServer } from '../../lib/supabaseServer';
import CatalogHub from '../../components/CatalogHub';

export const revalidate = 3600;

const TV_REALITY_KEYWORDS = ['reality', 'talk', 'news', 'game show', 'soap', 'documentary'];

function isTvOrRealityShow(item) {
  const t = String(item?.media_type || '').toLowerCase().trim();
  if (t === 'tv_show' || t === 'reality') return true;

  const isSeriesType =
    Number(item?.seasons_count || 0) > 0 ||
    t === 'tv' ||
    t === 'series' ||
    t === 'web_series' ||
    t === 'show';

  if (!isSeriesType) return false;

  const list = Array.isArray(item?.genres)
    ? item.genres.map((g) => (typeof g === 'string' ? g : g?.name || ''))
    : typeof item?.genres === 'string'
    ? item.genres.split(',')
    : [];
  return list.some((g) => TV_REALITY_KEYWORDS.some((kw) => g.toLowerCase().includes(kw)));
}

export const metadata = {
  title: 'TV & Reality Shows 2026 & 2025 — Bigg Boss, Khatron Ke Khiladi & Non-Fiction | PopcornMoviesHub',
  description:
    'Browse popular Indian and international TV shows, reality competitions, talk shows, and non-fiction series with episode guides and ratings.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/tv-shows' },
  robots: { index: true, follow: true },
};

export default async function TvShowsPage({ searchParams }) {
  const resolvedParams = (await searchParams) || {};
  const supabase = getSupabaseServer();

  const { data: rows } = await supabase
    .from('media_items')
    .select('*')
    .order('popularity', { ascending: false, nullsFirst: false })
    .limit(1000);

  const tvRealityItems = (rows || []).filter(isTvOrRealityShow).map((item) => ({
    ...item,
    release_year:
      item.release_year ||
      (item.release_date ? Number(String(item.release_date).slice(0, 4)) : null),
    imdb_rating: item.imdb_rating || item.tmdb_rating || item.vote_average || item.rating || null,
  }));

  return (
    <CatalogHub
      heading="TV & Reality Shows"
      subtitle="Dedicated hub for reality competitions, celebrity talk shows, game shows, and television broadcasts."
      badgeLabel="TV Show"
      items={tvRealityItems}
      initialYear={resolvedParams.year || 'all'}
      initialGenre={resolvedParams.genre || 'All Genres'}
      initialLang={resolvedParams.lang || 'all'}
      initialSort={resolvedParams.sort || 'trending'}
    />
  );
}
