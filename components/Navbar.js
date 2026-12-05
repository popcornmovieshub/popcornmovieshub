'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabaseClient } from '../lib/supabaseClient';

function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
}

export default function Navbar() {
  const router = useRouter();
  const modalInputRef = useRef(null);
  const itemRefs = useRef([]);

  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [user, setUser] = useState(null);

  const [modalTab, setModalTab] = useState('all'); // 'all' | 'titles' | 'people'
  const [suggestions, setSuggestions] = useState({ titles: [], people: [] });
  const [loadingSuggest, setLoadingSuggest] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    supabaseClient.auth.getUser().then(({ data }) => {
      setUser(data?.user || null);
    });
    const { data: listener } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });
    return () => listener?.subscription?.unsubscribe();
  }, []);

  // Global Ctrl+K / Cmd+K shortcut to open search modal
  useEffect(() => {
    function handleGlobalShortcut(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener('keydown', handleGlobalShortcut);
    return () => window.removeEventListener('keydown', handleGlobalShortcut);
  }, []);

  // Focus input & lock body scroll when Spotlight Search Modal opens
  useEffect(() => {
    if (searchOpen) {
      document.body.style.overflow = 'hidden';
      const t = setTimeout(() => modalInputRef.current?.focus(), 30);
      return () => {
        clearTimeout(t);
        document.body.style.overflow = '';
      };
    }
    document.body.style.overflow = '';
  }, [searchOpen]);

  // Debounced live autocomplete fetch
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions({ titles: [], people: [] });
      setLoadingSuggest(false);
      setActiveIndex(0);
      return;
    }

    const controller = new AbortController();
    setLoadingSuggest(true);

    const timer = setTimeout(() => {
      fetch(`/api/search-suggest?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      })
        .then((res) => res.json())
        .then((data) => {
          setSuggestions({
            titles: Array.isArray(data?.titles) ? data.titles : [],
            people: Array.isArray(data?.people) ? data.people : [],
          });
          setActiveIndex(0);
        })
        .catch((err) => {
          if (err?.name !== 'AbortError') {
            setSuggestions({ titles: [], people: [] });
          }
        })
        .finally(() => {
          setLoadingSuggest(false);
        });
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // Auto-scroll highlighted row into view
  useEffect(() => {
    const el = itemRefs.current[activeIndex];
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  const visibleTitles =
    modalTab === 'people'
      ? []
      : modalTab === 'all'
      ? suggestions.titles.slice(0, 6)
      : suggestions.titles;

  const visiblePeople =
    modalTab === 'titles'
      ? []
      : modalTab === 'all'
      ? suggestions.people.slice(0, 6)
      : suggestions.people;

  const navigableItems = [
    ...visibleTitles.map((t) => ({
      key: t.id,
      href: t.href,
    })),
    ...visiblePeople.map((p) => ({
      key: `p-${p.id}`,
      href: `/person/${toPersonSlug(p.name, p.id)}`,
    })),
  ];

  function cycleTab() {
    setModalTab((prev) => (prev === 'all' ? 'titles' : prev === 'titles' ? 'people' : 'all'));
    setActiveIndex(0);
  }

  function handleModalKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      setSearchOpen(false);
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      cycleTab();
      return;
    }

    if (e.key === 'ArrowDown' && navigableItems.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % navigableItems.length);
      return;
    }

    if (e.key === 'ArrowUp' && navigableItems.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? navigableItems.length - 1 : prev - 1
      );
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (navigableItems[activeIndex]) {
        const target = navigableItems[activeIndex].href;
        setSearchOpen(false);
        setMenuOpen(false);
        router.push(target);
      } else if (query.trim()) {
        setSearchOpen(false);
        setMenuOpen(false);
        router.push(`/search?q=${encodeURIComponent(query.trim())}`);
      }
    }
  }

  const trimmedQuery = query.trim();
  const totalCount = suggestions.titles.length + suggestions.people.length;

  return (
    <>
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

          {/* Primary Category Links (Separate Industries + Upcoming + Browse) */}
          <nav className="hidden lg:flex items-center gap-4 xl:gap-5 text-xs font-bold text-zinc-300">
            <Link href="/bollywood-movies" className="hover:text-amber-400 transition-colors">
              Bollywood
            </Link>
            <Link href="/hollywood-movies" className="hover:text-amber-400 transition-colors">
              Hollywood
            </Link>
            <Link href="/south-movies" className="hover:text-amber-400 transition-colors">
              South
            </Link>
            <Link href="/upcoming" className="hover:text-amber-400 transition-colors">
              Upcoming
            </Link>
            <Link href="/browse" className="hover:text-amber-400 transition-colors">
              Browse
            </Link>
            <Link href="/celebs" className="hover:text-amber-400 transition-colors">
              Celebs
            </Link>
            <Link href="/awards" className="hover:text-amber-400 transition-colors">
              Awards
            </Link>
          </nav>

          {/* Search Trigger Bar (Opens Spotlight Search Modal) */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex flex-1 max-w-sm items-center justify-between gap-2 rounded-lg border border-white/15 bg-zinc-900 px-3.5 py-1.5 text-left text-xs text-zinc-400 hover:border-amber-400/60 transition-colors"
          >
            <span className="flex items-center gap-2 truncate">
              <svg className="h-4 w-4 shrink-0 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span className="truncate">
                {trimmedQuery || 'Search movies, web series, actors...'}
              </span>
            </span>
            <kbd className="hidden sm:inline-block rounded border border-white/15 bg-zinc-950 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
              Ctrl K
            </kbd>
          </button>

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
                <p className="font-extrabold uppercase tracking-wider text-amber-400">
                  Bollywood &amp; South
                </p>
                <div className="flex flex-col space-y-2 text-zinc-300">
                  <Link href="/bollywood-movies" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    Bollywood Movies
                  </Link>
                  <Link href="/bollywood-series" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    Bollywood Web Series
                  </Link>
                  <Link href="/south-movies" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    South Indian Cinema
                  </Link>
                  <Link href="/tv-shows" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    TV &amp; Reality Shows
                  </Link>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="font-extrabold uppercase tracking-wider text-amber-400">
                  Hollywood &amp; Global
                </p>
                <div className="flex flex-col space-y-2 text-zinc-300">
                  <Link href="/hollywood-movies" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    Hollywood Movies
                  </Link>
                  <Link href="/hollywood-series" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    Hollywood Web Series
                  </Link>
                  <Link href="/upcoming" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    Upcoming Releases
                  </Link>
                  <Link href="/browse" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    Browse All Catalog
                  </Link>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="font-extrabold uppercase tracking-wider text-amber-400">
                  By Year &amp; Genre
                </p>
                <div className="flex flex-col space-y-2 text-zinc-300">
                  <Link href="/year/2026" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    2026 Releases
                  </Link>
                  <Link href="/year/2025" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    2025 Releases
                  </Link>
                  <Link href="/genre/action" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    Action Movies &amp; Series
                  </Link>
                  <Link href="/genre/thriller" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    Thriller &amp; Mystery
                  </Link>
                  <Link href="/genre/horror" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    Horror &amp; Supernatural
                  </Link>
                  <Link href="/genre/comedy" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    Comedy
                  </Link>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="font-extrabold uppercase tracking-wider text-amber-400">
                  Celebrities &amp; More
                </p>
                <div className="flex flex-col space-y-2 text-zinc-300">
                  <Link href="/celebs" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    Celebrities &amp; Directors
                  </Link>
                  <Link href="/awards" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    2026 Awards Winners
                  </Link>
                  <Link href="/watchlist" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    My Watchlist
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Spotlight / Command-Palette Search Modal */}
      {searchOpen && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 backdrop-blur-sm px-4 pt-10 sm:pt-20"
        >
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-zinc-950 shadow-2xl">
            {/* Search Input Header */}
            <div className="flex items-center gap-3 px-4 py-3.5">
              <svg className="h-5 w-5 shrink-0 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                ref={modalInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleModalKeyDown}
                placeholder="Search movies, web series, TV shows, actors..."
                autoComplete="off"
                className="flex-1 bg-transparent text-base sm:text-lg font-medium text-white placeholder-zinc-500 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    modalInputRef.current?.focus();
                  }}
                  className="text-xs font-semibold text-zinc-400 hover:text-white"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded-md border border-white/15 bg-zinc-900 px-2 py-1 text-[11px] font-bold text-zinc-400 hover:text-white"
              >
                ESC
              </button>
            </div>

            {/* Filter Tabs Row */}
            {trimmedQuery.length >= 2 && (
              <div className="flex items-center justify-between gap-2 border-t border-white/10 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setModalTab('all');
                      setActiveIndex(0);
                    }}
                    className={`rounded-full px-3.5 py-1 text-xs font-extrabold transition-colors ${
                      modalTab === 'all'
                        ? 'bg-amber-400 text-black'
                        : 'text-zinc-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    All {totalCount}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setModalTab('titles');
                      setActiveIndex(0);
                    }}
                    className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                      modalTab === 'titles'
                        ? 'bg-amber-400 text-black'
                        : 'text-zinc-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    Movies &amp; Series {suggestions.titles.length}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setModalTab('people');
                      setActiveIndex(0);
                    }}
                    className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                      modalTab === 'people'
                        ? 'bg-amber-400 text-black'
                        : 'text-zinc-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    People {suggestions.people.length}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={cycleTab}
                  className="hidden sm:inline-block rounded border border-white/15 bg-zinc-900 px-2 py-0.5 text-[11px] font-semibold text-zinc-400 hover:text-white"
                >
                  Tab
                </button>
              </div>
            )}

            {/* Scrollable Live Suggestions Body */}
            <div className="max-h-[60vh] overflow-y-auto border-t border-white/10">
              {trimmedQuery.length < 2 ? (
                <div className="px-4 py-8 text-center space-y-3">
                  <p className="text-xs sm:text-sm text-zinc-400">
                    Type at least 2 letters to see instant movies, web series &amp; celebrity recommendations.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {['Spider-Man', 'Stranger Things', 'Shah Rukh Khan', 'Pushpa', 'Khatron Ke Khiladi'].map(
                      (sample) => (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => {
                            setQuery(sample);
                            modalInputRef.current?.focus();
                          }}
                          className="rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:border-amber-400/60 hover:text-amber-400"
                        >
                          {sample}
                        </button>
                      )
                    )}
                  </div>
                </div>
              ) : loadingSuggest && totalCount === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-zinc-400">
                  Searching catalog &amp; celebrities for &ldquo;{trimmedQuery}&rdquo;...
                </div>
              ) : totalCount === 0 ? (
                <div className="px-4 py-8 text-center space-y-3">
                  <p className="text-xs sm:text-sm text-zinc-400">
                    No instant matches for &ldquo;{trimmedQuery}&rdquo;.
                  </
