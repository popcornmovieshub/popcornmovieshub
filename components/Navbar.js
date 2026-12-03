'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabaseClient } from '../lib/supabaseClient';

const MENU_SECTIONS = [
  {
    title: 'Movies',
    icon: '🎬',
    links: [
      { label: 'All Movies', href: '/movies' },
      { label: 'Release Calendar', href: '/movies?filter=upcoming' },
      { label: 'Top 250 Movies', href: '/movies?filter=top-rated' },
      { label: 'Most Popular Movies', href: '/movies?filter=popular' },
      { label: 'Top Box Office', href: '/movies?filter=box-office' },
      { label: 'India Movie Spotlight', href: '/indian-hits' },
    ],
  },
  {
    title: 'TV Shows & Web Series',
    icon: '📺',
    links: [
      { label: 'All Web Series & TV', href: '/series' },
      { label: "What's on TV & Streaming", href: '/series?filter=streaming' },
      { label: 'Top 250 TV Shows', href: '/series?filter=top-rated' },
      { label: 'Most Popular Series', href: '/series?filter=popular' },
    ],
  },
  {
    title: 'Indian Hits',
    icon: '🇮🇳',
    links: [
      { label: 'All Indian Hits', href: '/indian-hits' },
      { label: 'Bollywood (Hindi)', href: '/indian-hits?lang=hi' },
      { label: 'Telugu Cinema', href: '/indian-hits?lang=te' },
      { label: 'Tamil Cinema', href: '/indian-hits?lang=ta' },
      { label: 'Malayalam & Kannada', href: '/indian-hits?lang=south' },
    ],
  },
  {
    title: 'Celebs',
    icon: '🌟',
    links: [
      { label: 'Celebs Hub', href: '/celebs' },
      { label: 'Born Today', href: '/celebs#born-today' },
      { label: 'Trending People', href: '/celebs#trending' },
    ],
  },
  {
    title: 'Watch',
    icon: '▶️',
    links: [
      { label: 'What to Watch', href: '/watch' },
      { label: 'Latest Trailers', href: '/watch#trailers' },
      { label: 'Browse All Titles', href: '/browse' },
    ],
  },
  {
    title: 'Awards & News',
    icon: '🏆',
    links: [
      { label: 'Awards Central & Oscars', href: '/awards' },
      { label: 'Best of 2026', href: '/awards#best-2026' },
      { label: 'Trending Entertainment News', href: '/articles' },
    ],
  },
];

export default function Navbar() {
  const router = useRouter();
  const searchInputRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [user, setUser] = useState(null);

  useEffect(() => {
    supabaseClient.auth.getUser().then(({ data }) => {
      setUser(data?.user || null);
    });

    const { data: listener } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });

    function handleKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      listener?.subscription?.unsubscribe();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  function handleSearch(e) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      router.push('/browse');
      return;
    }
    setMenuOpen(false);
    router.push(`/browse?q=${encodeURIComponent(q)}`);
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-zinc-800/90 bg-zinc-950/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          {/* Custom Logo */}
          <Link
            href="/"
            className="flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-400 px-2.5 py-1 text-black font-black tracking-tight text-sm sm:text-base hover:bg-amber-300 transition-colors"
          >
            <span>PopcornMoviesHub</span>
          </Link>

          {/* IMDb-style 3-Line Menu Button */}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open full navigation menu"
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold text-white hover:bg-zinc-800 transition-colors"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.3} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            <span>Menu</span>
          </button>

          {/* Quick Nav Links (Desktop) */}
          <nav className="hidden lg:flex items-center gap-4 text-xs font-semibold text-zinc-300">
            <Link href="/movies" className="hover:text-amber-400 transition-colors">
              Movies
            </Link>
            <Link href="/series" className="hover:text-amber-400 transition-colors">
              Web Series
            </Link>
            <Link href="/indian-hits" className="hover:text-amber-400 transition-colors">
              Indian Hits
            </Link>
            <Link href="/celebs" className="hover:text-amber-400 transition-colors">
              Celebs
            </Link>
            <Link href="/awards" className="hover:text-amber-400 transition-colors">
              Awards
            </Link>
          </nav>

          {/* Search Bar */}
          <form onSubmit={handleSearch} className="relative flex-1 max-w-xl mx-auto">
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search movies, series, celebs..."
              className="w-full rounded-lg border border-zinc-700/90 bg-zinc-900 py-1.5 pl-3.5 pr-16 text-xs sm:text-sm text-white placeholder-zinc-400 focus:border-amber-400 focus:outline-none"
            />
            <span className="hidden sm:inline-block absolute right-9 top-1/2 -translate-y-1/2 rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
              Ctrl K
            </span>
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-amber-400"
            >
              🔍
            </button>
          </form>

          {/* Watchlist & Sign In */}
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/watchlist"
              className="hidden sm:flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-zinc-200 hover:bg-zinc-800 transition-colors"
            >
              <span className="text-amber-400">+</span>
              <span>Watchlist</span>
            </Link>

            {user ? (
              <Link
                href="/watchlist"
                className="rounded-lg bg-zinc-800 border border-zinc-700 px-3 py-1.5 text-xs font-bold text-amber-400 hover:bg-zinc-700 transition-colors"
              >
                {user.user_metadata?.full_name?.split(' ')[0] || 'My Account'}
              </Link>
            ) : (
              <Link
                href="/login"
                className="rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-black hover:bg-amber-300 transition-colors"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* IMDb-Style Full-Screen Overlay Menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-zinc-950/98 backdrop-blur-lg">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-5">
              <Link
                href="/"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg bg-amber-400 px-3 py-1.5 text-lg font-black text-black"
              >
                PopcornMoviesHub
              </Link>

              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-400 text-lg font-black text-black hover:bg-amber-300"
              >
                ✕
              </button>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {MENU_SECTIONS.map((section) => (
                <div key={section.title} className="space-y-3">
                  <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
                    <span>{section.icon}</span>
                    <span>{section.title}</span>
                  </h2>
                  <ul className="space-y-2 pl-7">
                    {section.links.map((item) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setMenuOpen(false)}
                          className="text-sm text-zinc-300 hover:text-amber-400 transition-colors"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800 pt-6 text-xs text-zinc-400">
              <div className="flex flex-wrap gap-4">
                <Link href="/watchlist" onClick={() => setMenuOpen(false)} className="hover:text-white">
                  My Watchlist
                </Link>
                <Link href="/about" onClick={() => setMenuOpen(false)} className="hover:text-white">
                  About Us
                </Link>
                <Link href="/contact" onClick={() => setMenuOpen(false)} className="hover:text-white">
                  Contact
                </Link>
              </div>
              <span>Verified Ratings, Trailers &amp; OTT Guide</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
