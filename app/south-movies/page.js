import { getHubCatalog } from '../../lib/catalogQueries';
import IndustryHubClient from '../../components/IndustryHubClient';

export const revalidate = 3600;

export const metadata = {
  title: 'South Indian Movies & Series — Telugu, Tamil, Malayalam & Kannada | PopcornMoviesHub',
  description:
    'Explore blockbuster South Indian movies and web series in Telugu, Tamil, Malayalam, and Kannada with ratings and cast.',
};

export default async function SouthMoviesPage({ searchParams }) {
  const params = await searchParams;
  const items = await getHubCatalog({ industry: 'south', mediaType: 'all' });

  return (
    <IndustryHubClient
      badge="South Indian Cinema"
      title="South Indian Movies & Web Series"
      description="Filter Telugu, Tamil, Malayalam, and Kannada blockbusters by language, release year, genre, and ratings."
      items={items}
      mode="south"
      initialYear={params?.year || 'all'}
      initialGenre={params?.genre || 'all'}
    />
  );
}
