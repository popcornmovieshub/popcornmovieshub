import { getHubCatalog } from '../../lib/catalogQueries';
import IndustryHubClient from '../../components/IndustryHubClient';

export const revalidate = 3600;

export const metadata = {
  title: 'Hollywood Movies — Top English Films, Ratings & Trailers | PopcornMoviesHub',
  description:
    'Browse blockbuster and critically acclaimed Hollywood movies filtered by release year, genre, and verified ratings.',
};

export default async function HollywoodMoviesPage({ searchParams }) {
  const params = await searchParams;
  const items = await getHubCatalog({ industry: 'hollywood', mediaType: 'movie' });

  return (
    <IndustryHubClient
      badge="Hollywood Cinema"
      title="Hollywood Movies"
      description="Discover top-rated and latest English feature films across action, sci-fi, horror, thriller, and drama."
      items={items}
      initialYear={params?.year || 'all'}
      initialGenre={params?.genre || 'all'}
    />
  );
}
