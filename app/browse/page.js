import { getHubCatalog } from '../../lib/catalogQueries';
import BrowseHubClient from '../../components/BrowseHubClient';

export const revalidate = 3600;

export const metadata = {
  title: 'Discover Movies, Web Series & TV Shows | PopcornMoviesHub',
  description:
    'Explore Bollywood, Hollywood, South Indian, Animated, Comedy, Horror, and upcoming releases filtered by year, type, and ratings.',
};

export default async function BrowseAllPage({ searchParams }) {
  const resolvedParams = (await searchParams) || {};
  const allItems = await getHubCatalog({ industry: 'all', mediaType: 'all' });

  return <BrowseHubClient items={allItems} initialParams={resolvedParams} />;
}
