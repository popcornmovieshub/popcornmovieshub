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
  const searchBoxRef = useRef(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [user, setUser] = useState(null);

  const [suggestions, setSuggestions] = useState({ titles: [], celebs: [] });
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [loadingSuggest, setLoadingSuggest] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    supabaseClient.auth.getUser().then(({ data }) => {
      setUser(data?.user || null);
    });
    const { data: listener } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });
    return () => listener?.subscription?.unsubscribe();
  }, []);

  // Close dropdown when clicking outside search box
  useEffect(() => {
    function handleOutsideClick(e) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSuggestOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Debounced live autocomplete fetch
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions({ titles: [], celebs: [] });
      setSuggestOpen(false);
      setLoadingSuggest(false);
      setActiveIndex(-1);
      return;
    }

    const controller = new AbortController();
    setLoadingSuggest(true);
    setSuggestOpen(true);

    const timer = setTimeout(() => {
      fetch(`/api/search-suggest?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      })
        .then((res) => res.json())
        .then((data) => {
          setSuggestions({
            titles: Array.isArray(data?.titles) ? data.titles : [],
            celebs: Array.isArray(data?.celebs) ? data.celebs : [],
          });
          setActiveIndex(-1);
        })
        .catch((err) => {
          if (err?.name !== 'AbortError') {
            setSuggestions({ titles: [], celebs: [] });
          }
        })
        .finally(() => {
          setLoadingSuggest(false);
        });
    }, 240);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const flatNavigableItems = [
    ...suggestions.titles.map((t) => ({
      key: `t-${t.id}`,
      href: `/title/${t.slug}`,
    })),
    ...suggestions.celebs.map((c) => ({
      key: `c-${c.id}`,
      href: `/person/${toPersonSlug(c.name, c.id)}`,
    })),
  ];

  function handleKeyDown(e) {
    if (!suggestOpen || flatNavigableItems.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatNavigableItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? flatNavigableItems.length - 1 : prev - 1
      );
    } else if (e.key === 'Escape') {
      setSuggestOpen(false);
      setActiveIndex(-1);
    } else if (e.key === 'Enter' && activeIndex >= 0 && flatNavigableItems[activeIndex]) {
      e.preventDefault();
      const targetHref = flatNavigableItems[activeIndex].href;
      setSuggestOpen(false);
      setMenuOpen(false);
      router.push(targetHref);
    }
  }

  function handleSearch(e) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setSuggestOpen(false);
    setMenuOpen(false);
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  const trimmedQuery = query.trim();
  const hasAnySuggestions =
    suggestions.titles.length > 0 || suggestions.celebs.length > 0;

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

        {/* Search Input + Live Auto-Recommendation Dropdown */}
        <div ref={searchBoxRef} className="relative flex-1 max-w-md">
          <form onSubmit={handleSearch}>
            <div className="relative">
              <input
                type="search"
                value={query}
                onFocus={() => {
                  if (trimmedQuery.length >= 2) setSuggestOpen(true);
                }}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search movies, web series, actors..."
                autoComplete="off"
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

          {/* Instant Live Dropdown */}
          {suggestOpen && trimmedQuery.length >= 2 && (
            <div className="absolute left-0 right-0 top-full mt-2 z-50 overflow-hidden rounded-2xl border border-white/15 bg-zinc-950 shadow-2xl">
              {loadingSuggest && !hasAnySuggestions ? (
                <div className="px-4 py-4 text-xs text-zinc-400">
                  Searching for &ldquo;{trimmedQuery}&rdquo;...
                </div>
              ) : !hasAnySuggestions ? (
                <div className="px-4 py-4 text-xs text-zinc-400">
                  No instant matches for &ldquo;{trimmedQuery}&rdquo;. Press Enter for full search.
                </div>
              ) : (
                <div className="max-h-[75vh] overflow-y-auto divide-y divide-white/10">
                  {/* Titles Section */}
                  {suggestions.titles.length > 0 && (
                    <div className="py-1.5">
                      <p className="px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-zinc-400">
                        Movies &amp; Series
                      </p>
                      {suggestions.titles.map((item, idx) => {
                        const isHighlighted = activeIndex === idx;
                        return (
                          <Link
                            key={`sug-title-${item.id}`}
                            href={`/title/${item.slug}`}
                            onClick={() => {
                              setSuggestOpen(false);
                              setMenuOpen(false);
                            }}
                            className={`flex items-center justify-between gap-3 px-3.5 py-2 transition-colors ${
                              isHighlighted ? 'bg-white/10' : 'hover:bg-white/[0.06]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="h-12 w-8 shrink-0 overflow-hidden rounded bg-zinc-800 border border-white/10">
                                {item.poster ? (
                                  <img
                                    src={item.poster}
                                    alt={item.title}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-[9px] font-bold text-zinc-500">
                                    {item.type === 'Movie' ? 'FILM' : 'TV'}
                                  </div>
                                )}
                              </div>

                              <div className="min-w-0">
                                <p className="text-xs sm:text-sm font-bold text-white line-clamp-1">
                                  {item.title}
                                </p>
                                <p className="text-[11px] text-zinc-400">
                                  {item.year || 'TBA'} • {item.type}
                                </p>
                              </div>
                            </div>

                            {item.rating > 0 && (
                              <span className="shrink-0 inline-flex items-center gap-1 rounded bg-zinc-900 px-2 py-0.5 text-[11px] font-bold text-amber-400 border border-white/10">
                                <svg className="h-2.5 w-2.5 fill-amber-400" viewBox="0 0 24 24">
                                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                                </svg>
                                {Number(item.rating).toFixed(1)}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  )}

                  {/* Celebrities Section */}
                  {suggestions.celebs.length > 0 && (
                    <div className="py-1.5">
                      <p className="px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-zinc-400">
                        Celebrities &amp; Directors
                      </p>
                      {suggestions.celebs.map((person, cIdx) => {
                        const combinedIdx = suggestions.titles.length + cIdx;
                        const isHighlighted = activeIndex === combinedIdx;
                        return (
                          <Link
                            key={`sug-celeb-${person.id}`}
                            href={`/person/${toPersonSlug(person.name, person.id)}`}
                            onClick={() => {
                              setSuggestOpen(false);
                              setMenuOpen(false);
                            }}
                            className={`flex items-center gap-3 px-3.5 py-2 transition-colors ${
                              isHighlighted ? 'bg-white/10' : 'hover:bg-white/[0.06]'
                            }`}
                          >
                            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-zinc-800 border border-white/15">
                              {person.profilePath ? (
                                <img
                                  src={person.profilePath}
                                  alt={person.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-xs font-bold text-zinc-400">
                                  {person.name?.[0] || '?'}
                                </div>
                              )}
                            </div>

                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-white line-clamp-1">
                                {person.name}
                              </p>
                              <p className="text-[11px] text-zinc-400 line-clamp-1">
                                {person.department}
                                {person.knownFor ? ` • ${person.knownFor}` : ''}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Footer See All Results Link */}
              <Link
                href={`/search?q=${encodeURIComponent(trimmedQuery)}`}
                onClick={() => {
                  setSuggestOpen(false);
                  setMenuOpen(false);
                }}
                className="flex items-center justify-between border-t border-white/10 bg-zinc-900/90 px-3.5 py-2.5 text-xs font-bold text-amber-400 hover:bg-zinc-900"
              >
                <span>See all results for &ldquo;{trimmedQuery}&rdquo;</span>
                <span>→</span>
              </Link>
            </div>
          )}
        </div>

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
