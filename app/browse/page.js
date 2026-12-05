import { getHubCatalog } from '../../lib/catalogQueries';
import BrowseHubClient from '../../components/BrowseHubClient';

export const revalidate = 3600;

export const metadata = {
  title: 'Browse All — Bollywood, Hollywood, South, Animated, Comedy & Horror | PopcornMoviesHub',
  description:
    'Browse the complete PopcornMoviesHub catalog across Bollywood, Hollywood, South Indian, Animated, Comedy, Horror, and upcoming releases filtered by year, type, and ratings.',
};

export default async function BrowseAllPage() {
  const allItems = await getHubCatalog({ industry: 'all', mediaType: 'all' });

  return <BrowseHubClient items={allItems} />;
}
