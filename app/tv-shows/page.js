import { getHubCatalog } from '../../lib/catalogQueries';
import IndustryHubClient from '../../components/IndustryHubClient';

export const revalidate = 3600;

export const metadata = {
  title: 'TV Shows, Daily Serials & Reality Shows | PopcornMoviesHub',
  description:
    'Explore popular Hindi and international TV shows, daily soap serials, reality competitions, and talk shows with episode guides and ratings.',
};

export default async function TvShowsPage() {
  const tvShows = await getHubCatalog({ industry: 'all', mediaType: 'tv_show' });

  return (
    <IndustryHubClient
      badge="Television & Reality"
      title="TV Shows, Serials & Reality Shows"
      description="Popular broadcast TV serials, reality competitions, and talk shows across Hindi and international television."
      items={tvShows}
      mode="standard"
    />
  );
}
