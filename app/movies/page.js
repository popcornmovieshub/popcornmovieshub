import { getSupabaseServer } from '../../lib/supabaseServer';
import CatalogHub from '../../components/CatalogHub';

export const revalidate = 3600;

function isMovieRow(item) {
  const t = String(item?.media_type || '').toLowerCase().trim();
  const hasSeasons =
    Number(item?.seasons_count || 0) > 0 ||
    (Array.isArray(item?.seasons_data) && item.seasons_data.length > 0);
  if (hasSeasons) return false;
  return t === 'movie' || t === 'film' || t === '';
}

export const metadata = {
  title: 'Movies 2026, 2025 & All-Time Hits — Sci-Fi, Horror, Comedy & Ratings | PopcornMoviesHub',
  description:
    'Browse 2026 and 2025 new movie releases, Science Fiction, Horror, Comedy, Action, and Bollywood, South Indian & Hollywood box office hits.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/movies' },
  robots: { index: true, follow: true },
};

export default async function MoviesPage({ searchParams }) {
  const resolvedParams = (await searchParams) || {};
  const supabase = getSupabaseServer();

  const { data: rows } = await supabase
    .from('media_items')
    .select('*')
    .order('popularity', { ascending: false, nullsFirst: false })
    .limit(1000);

  const moviesOnly = (rows || []).filter(isMovieRow).map((item) => ({
    ...item,
    release_year:
      item.release_year ||
      (item.release_date ? Number(String(item.release_date).slice(0, 4)) : null),
    imdb_rating: item.imdb_rating || item.tmdb_rating || item.vote_average || item.rating || null,
  }));

  return (
    <CatalogHub
      heading="Movies — 2026, 2025 & Genre Collections"
      subtitle="Explore the latest theatrical releases, Science Fiction, Horror, Comedy, and top-rated Bollywood, South Indian, and Hollywood feature films."
      badgeLabel="Movie"
      items={moviesOnly}
      initialYear={resolvedParams.year || 'all'}
      initialGenre={resolvedParams.genre || 'All Genres'}
      initialLang={resolvedParams.lang || 'all'}
      initialSort={resolvedParams.sort || 'trending'}
    />
  );
}
