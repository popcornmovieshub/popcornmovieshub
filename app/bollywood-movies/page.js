import { getHubCatalog } from '../../lib/catalogQueries';
import IndustryHubClient from '../../components/IndustryHubClient';

export const revalidate = 3600;

export const metadata = {
  title: 'Bollywood Movies — Latest Hindi Films, Ratings & OTT | PopcornMoviesHub',
  description:
    'Explore latest and top-rated Bollywood Hindi movies by year, genre, IMDb ratings, cast, and streaming availability.',
};

export default async function BollywoodMoviesPage({ searchParams }) {
  const params = await searchParams;
  const items = await getHubCatalog({ industry: 'bollywood', mediaType: 'movie' });

  return (
    <IndustryHubClient
      badge="Bollywood Cinema"
      title="Bollywood Movies"
      description="Browse released and trending Hindi movies with verified IMDb & TMDB scores, full cast details, trailers, and where to watch online."
      items={items}
      initialYear={params?.year || 'all'}
      initialGenre={params?.genre || 'all'}
    />
  );
}
