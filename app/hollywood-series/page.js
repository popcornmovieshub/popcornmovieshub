import { getHubCatalog } from '../../lib/catalogQueries';
import IndustryHubClient from '../../components/IndustryHubClient';

export const revalidate = 3600;

export const metadata = {
  title: 'Hollywood Web Series — Best English TV & Streaming Series | PopcornMoviesHub',
  description:
    'Explore top-rated Hollywood web series with complete episode guides, cast profiles, ratings, and streaming details.',
};

export default async function HollywoodSeriesPage({ searchParams }) {
  const params = await searchParams;
  const items = await getHubCatalog({ industry: 'hollywood', mediaType: 'tv' });

  return (
    <IndustryHubClient
      badge="Global Streaming Series"
      title="Hollywood Web Series"
      description="Track top-rated English web series with season guides, episode counts, IMDb ratings, and where to stream."
      items={items}
      initialYear={params?.year || 'all'}
      initialGenre={params?.genre || 'all'}
    />
  );
}
