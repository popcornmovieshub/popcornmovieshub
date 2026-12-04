'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabaseClient } from '../lib/supabaseClient';

export default function Navbar() {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [user, setUser] = useState(null);

  useEffect(() => {
    supabaseClient.auth.getUser().then(({ data }) => {
      setUser(data?.user || null);
    });
    const { data: listener } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });
    return () => listener?.subscription?.unsubscribe();
  }, []);

  function handleSearch(e) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setMenuOpen(false);
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-zinc-950/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
        {/* Brand + Menu Trigger */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="rounded-lg bg-amber-400 px-2.5 py-1 text-sm sm:text-base font-black tracking-tight text-black"
          >
            PopcornMoviesHub
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-xs font-bold text-zinc-200 hover:border-amber-400/60 hover:text-amber-400 transition-colors"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
            <span>Menu</span>
          </button>
        </div>

        {/* Primary Category Links */}
        <nav className="hidden lg:flex items-center gap-5 text-xs font-bold text-zinc-300">
          <Link href="/movies" className="hover:text-amber-400 transition-colors">
            Movies
          </Link>
          <Link href="/series" className="hover:text-amber-400 transition-colors">
            Web Series
          </Link>
          <Link href="/tv-shows" className="hover:text-amber-400 transition-colors">
            TV Shows
          </Link>
          <Link href="/movies?year=2026" className="hover:text-amber-400 transition-colors">
            2026 Releases
          </Link>
          <Link href="/celebs" className="hover:text-amber-400 transition-colors">
            Celebs
          </Link>
        </nav>

        {/* Search Input */}
        <form onSubmit={handleSearch} className="flex-1 max-w-md">
          <div className="relative">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search movies, web series, actors..."
              className="w-full rounded-lg border border-white/15 bg-zinc-900 py-1.5 pl-3.5 pr-9 text-xs text-white placeholder-zinc-500 focus:border-amber-400 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-amber-400"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>
          </div>
        </form>

        {/* Watchlist & User */}
        <div className="flex items-center gap-2.5">
          <Link
            href="/watchlist"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-xs font-bold text-zinc-200 hover:border-amber-400/60 hover:text-amber-400 transition-colors"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <span>Watchlist</span>
          </Link>

          {user ? (
            <Link
              href="/watchlist"
              className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-bold text-amber-400 hover:bg-zinc-700"
            >
              {user.email?.split('@')[0] || 'Account'}
            </Link>
          ) : (
            <Link
              href="/login"
              className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-black hover:bg-amber-300"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>

      {/* Expandable Mega Menu */}
      {menuOpen && (
        <div className="border-t border-white/10 bg-zinc-950 px-4 py-6">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 sm:grid-cols-4 text-xs">
            <div className="space-y-2.5">
              <p className="font-extrabold uppercase tracking-wider text-amber-400">Movies</p>
              <div className="flex flex-col space-y-2 text-zinc-300">
                <Link href="/movies" onClick={() => setMenuOpen(false)} className="hover:text-white">All Movies</Link>
                <Link href="/movies?year=2026" onClick={() => setMenuOpen(false)} className="hover:text-white">2026 Movies</Link>
                <Link href="/movies?year=2025" onClick={() => setMenuOpen(false)} className="hover:text-white">2025 Movies</Link>
                <Link href="/movies?lang=hi" onClick={() => setMenuOpen(false)} className="hover:text-white">Bollywood (Hindi)</Link>
                <Link href="/movies?lang=south" onClick={() => setMenuOpen(false)} className="hover:text-white">South Indian Cinema</Link>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="font-extrabold uppercase tracking-wider text-amber-400">Web Series &amp; TV</p>
              <div className="flex flex-col space-y-2 text-zinc-300">
                <Link href="/series" onClick={() => setMenuOpen(false)} className="hover:text-white">All Web Series</Link>
                <Link href="/series?year=2026" onClick={() => setMenuOpen(false)} className="hover:text-white">2026 Web Series</Link>
                <Link href="/series?year=2025" onClick={() => setMenuOpen(false)} className="hover:text-white">2025 Web Series</Link>
                <Link href="/tv-shows" onClick={() => setMenuOpen(false)} className="hover:text-white">TV &amp; Reality Shows</Link>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="font-extrabold uppercase tracking-wider text-amber-400">Browse by Genre</p>
              <div className="flex flex-col space-y-2 text-zinc-300">
                <Link href="/movies?genre=Science%20Fiction" onClick={() => setMenuOpen(false)} className="hover:text-white">Science Fiction</Link>
                <Link href="/movies?genre=Horror" onClick={() => setMenuOpen(false)} className="hover:text-white">Horror &amp; Supernatural</Link>
                <Link href="/movies?genre=Comedy" onClick={() => setMenuOpen(false)} className="hover:text-white">Comedy</Link>
                <Link href="/movies?genre=Action" onClick={() => setMenuOpen(false)} className="hover:text-white">Action &amp; Thriller</Link>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="font-extrabold uppercase tracking-wider text-amber-400">More</p>
              <div className="flex flex-col space-y-2 text-zinc-300">
                <Link href="/celebs" onClick={() => setMenuOpen(false)} className="hover:text-white">Celebrities &amp; Directors</Link>
                <Link href="/watchlist" onClick={() => setMenuOpen(false)} className="hover:text-white">My Watchlist</Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
