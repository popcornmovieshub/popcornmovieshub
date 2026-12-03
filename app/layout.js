import './globals.css';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export const metadata = {
  metadataBase: new URL('https://popcornmovieshub.vercel.app'),
  title: {
    default: 'PopcornMoviesHub — Ratings, Trailers, Box Office & Where to Watch',
    template: '%s | PopcornMoviesHub',
  },
  description:
    'Explore IMDb-style ratings, official trailers, box office collections, cast profiles, and OTT streaming availability for Bollywood, South Indian, and Hollywood movies & web series.',
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased flex flex-col">
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
