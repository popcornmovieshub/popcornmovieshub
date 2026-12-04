import WatchlistClient from '../../components/WatchlistClient';

export const metadata = {
  title: 'My Watchlist & Watched Movies | PopcornMoviesHub',
  description: 'Manage your saved movies, web series, and watched history on PopcornMoviesHub.',
  robots: { index: false, follow: false },
};

export default function WatchlistPage() {
  return <WatchlistClient />;
}
