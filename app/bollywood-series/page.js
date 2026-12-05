import { getHubCatalog } from '../../lib/catalogQueries';
import IndustryHubClient from '../../components/IndustryHubClient';

export const revalidate = 3600;

export const metadata = {
  title: 'Bollywood Web Series — Top Hindi OTT Shows & Episode Guides | PopcornMoviesHub',
  description:
    'Discover the best Hindi web series on Netflix, Prime Video, JioHotstar, Zee5, and SonyLIV with episode lists and ratings.',
};

export default async function BollywoodSeriesPage({ searchParams }) {
  const params = await searchParams;
  const items = await getHubCatalog({ industry: 'bollywood', mediaType: 'tv' });

  return (
    <IndustryHubClient
      badge="Hindi OTT Originals"
      title="Bollywood Web Series"
      description="Explore popular Hindi web series with season-by-season episode guides, IMDb ratings, star cast, and streaming platforms."
      items={items}
      initialYear={params?.year || 'all'}
      initialGenre={params?.genre || 'all'}
    />
  );
}
