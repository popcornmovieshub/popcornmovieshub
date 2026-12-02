import Link from 'next/link';
import './globals.css';
import { SITE_NAME, SITE_URL } from '../lib/seo';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} – Movies, Web Series, OTT Release, Cast, Ratings & Trailers`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    'Discover trending Bollywood, South Indian, and Hollywood movies & web series with IMDb ratings, OTT streaming platforms, cast details, and official trailers.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-zinc-950 text-zinc-100 antialiased">
        <header className="sticky top-0 z-50 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5">
            <Link href="/" className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-white">
              <span className="rounded-lg bg-amber-500 px-2 py-0.5 text-sm font-black text-black">
                PMH
              </span>
              <span>
                Popcorn<span className="text-amber-400">MoviesHub</span>
              </span>
            </Link>

            <nav className="flex items-center gap-5 text-sm font-medium text-zinc-300">
              <Link href="/" className="hover:text-amber-400 transition-colors">
                Home
              </Link>
              <Link href="/browse?type=movie" className="hover:text-amber-400 transition-colors">
                Movies
              </Link>
              <Link href="/browse?type=tv" className="hover:text-amber-400 transition-colors">
                Web Series
              </Link>
              <Link href="/browse?lang=indian" className="hover:text-amber-400 transition-colors">
                Indian Hits
              </Link>
            </nav>

            <form action="/browse" method="get" className="w-full sm:w-auto">
              <div className="flex items-center rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 focus-within:border-amber-500">
                <input
                  type="text"
                  name="q"
                  placeholder="Search movies, series..."
                  className="w-full sm:w-52 bg-transparent text-sm text-white placeholder-zinc-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="ml-2 text-xs font-semibold text-amber-400 hover:text-amber-300"
                >
                  Search
                </button>
              </div>
            </form>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="mt-16 border-t border-zinc-800/80 bg-zinc-950 py-8 text-center text-xs text-zinc-500">
          <div className="mx-auto max-w-7xl px-4 space-y-2">
            <p className="font-semibold text-zinc-300">{SITE_NAME}</p>
            <p>
              Automated Movie &amp; Web Series Database — Ratings, Cast, OTT Streaming Info &amp; Official Trailers.
            </p>
            <p>Movie &amp; TV metadata powered by TMDB &amp; OMDb.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
