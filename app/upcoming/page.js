import { getHubCatalog } from '../../lib/catalogQueries';
import IndustryHubClient from '../../components/IndustryHubClient';

export const revalidate = 3600;

export const metadata = {
  title: 'Most Anticipated Upcoming Movies & Web Series (2026–2027) | PopcornMoviesHub',
  description:
    'Track upcoming Bollywood, Hollywood, and South Indian movies and web series with release dates, cast, storylines, and trailers.',
};

export default async function UpcomingPage({ searchParams }) {
  const params = await searchParams;
  const items = await getHubCatalog({ industry: 'all', mediaType: 'all', upcomingOnly: true });

  return (
    <IndustryHubClient
      badge="Release Calendar"
      title="Most Anticipated Upcoming Releases"
      description="Check official release dates, production updates, star cast, and storylines for upcoming Bollywood, Hollywood, and South Indian titles."
      items={items}
      mode="upcoming"
      initialYear={params?.year || 'all'}
      initialGenre={params?.genre || 'all'}
    />
  );
}
