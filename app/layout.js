import './globals.css';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#09090b',
};

export const metadata = {
  metadataBase: new URL('https://popcornmovieshub.vercel.app'),
  title: {
    default: 'PopcornMoviesHub — Bollywood, Hollywood & South Movies, Web Series & OTT Guide',
    template: '%s | PopcornMoviesHub',
  },
  description:
    'Discover latest Bollywood, Hollywood, and South Indian movies, web series, verified ratings, cast profiles, trailers, and OTT streaming guides.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark overflow-x-hidden">
      <body className="min-h-screen w-full overflow-x-hidden bg-zinc-950 text-zinc-100 antialiased selection:bg-amber-400 selection:text-zinc-950 flex flex-col">
        <Navbar />
        <main className="flex-1 w-full overflow-x-hidden">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
