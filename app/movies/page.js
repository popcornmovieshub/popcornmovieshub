import { getSupabaseServer } from '../../lib/supabaseServer';
import CatalogHub from '../../components/CatalogHub';

export const revalidate = 3600;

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
    .select(
      'id, title, slug, poster_url, poster_path, release_year, release_date, imdb_rating, tmdb_rating, genres, original_language, media_type, popularity, revenue'
    )
    .eq('media_type', 'movie')
    .order('popularity', { ascending: false, nullsFirst: false })
    .limit(600);

  return (
    <CatalogHub
      heading="Movies — 2026, 2025 & Genre Collections"
      subtitle="Explore the latest theatrical releases, Science Fiction, Horror, Comedy, and top-rated Bollywood, South Indian, and Hollywood feature films."
      badgeLabel="Movie"
      items={rows || []}
      initialYear={resolvedParams.year || 'all'}
      initialGenre={resolvedParams.genre || 'All Genres'}
      initialLang={resolvedParams.lang || 'all'}
      initialSort={resolvedParams.sort || 'trending'}
    />
  );
}
