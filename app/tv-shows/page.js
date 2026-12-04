import { getSupabaseServer } from '../../lib/supabaseServer';
import CatalogHub from '../../components/CatalogHub';

export const revalidate = 3600;

const TV_REALITY_KEYWORDS = ['reality', 'talk', 'news', 'game show', 'soap', 'documentary'];

function isTvOrRealityShow(item) {
  if (String(item.media_type || '').toLowerCase() === 'tv_show') return true;
  const list = Array.isArray(item.genres)
    ? item.genres.map((g) => (typeof g === 'string' ? g : g?.name || ''))
    : typeof item.genres === 'string'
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
    .select(
      'id, title, slug, poster_url, poster_path, release_year, release_date, imdb_rating, tmdb_rating, genres, original_language, media_type, popularity, revenue'
    )
    .in('media_type', ['tv', 'series', 'tv_show'])
    .order('popularity', { ascending: false, nullsFirst: false })
    .limit(600);

  const tvRealityItems = (rows || []).filter(isTvOrRealityShow);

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
