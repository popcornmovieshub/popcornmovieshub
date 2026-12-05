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
  const [modalTab, setModalTab] = useState('all');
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

  useEffect(() => {
    if (!searchOpen) {
      document.body.style.overflow = '';
      return;
    }
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => modalInputRef.current?.focus(), 30);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = '';
    };
  }, [searchOpen]);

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
    ...visibleTitles.map((t) => ({ key: t.id, href: t.href })),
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
    } else if (e.key === 'Tab') {
      e.preventDefault();
      cycleTab();
    } else if (e.key === 'ArrowDown' && navigableItems.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % navigableItems.length);
    } else if (e.key === 'ArrowUp' && navigableItems.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? navigableItems.length - 1 : prev - 1));
    } else if (e.key === 'Enter') {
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-xs font-bold text-zinc-200 hover:border-amber-400/60 hover:text-amber-400"
            >
              <span>Menu</span>
            </button>
          </div>

          <nav className="hidden lg:flex items-center gap-4 text-xs font-bold text-zinc-300">
            <Link href="/bollywood-movies" className="hover:text-amber-400">
              Bollywood
            </Link>
            <Link href="/hollywood-movies" className="hover:text-amber-400">
              Hollywood
            </Link>
            <Link href="/south-movies" className="hover:text-amber-400">
              South
            </Link>
            <Link href="/upcoming" className="hover:text-amber-400">
              Upcoming
            </Link>
            <Link href="/browse" className="hover:text-amber-400">
              Browse
            </Link>
            <Link href="/celebs" className="hover:text-amber-400">
              Celebs
            </Link>
            <Link href="/awards" className="hover:text-amber-400">
              Awards
            </Link>
          </nav>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex flex-1 max-w-sm items-center justify-between gap-2 rounded-lg border border-white/15 bg-zinc-900 px-3.5 py-1.5 text-left text-xs text-zinc-400 hover:border-amber-400/60"
          >
            <span className="truncate">
              {trimmedQuery || 'Search movies, series, actors...'}
            </span>
            <kbd className="hidden sm:inline-block rounded border border-white/15 bg-zinc-950 px-1.5 py-0.5 text-[10px] font-semibold">
              Ctrl K
            </kbd>
          </button>

          <div className="flex items-center gap-2.5">
            <Link
              href="/watchlist"
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-xs font-bold text-zinc-200 hover:border-amber-400/60 hover:text-amber-400"
            >
              + Watchlist
            </Link>
            {user ? (
              <Link
                href="/watchlist"
                className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-bold text-amber-400"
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

        {menuOpen && (
          <div className="border-t border-white/10 bg-zinc-950 px-4 py-6">
            <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 sm:grid-cols-4 text-xs">
              <div className="space-y-2">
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

              <div className="space-y-2">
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
                    Browse All
                  </Link>
                </div>
              </div>

              <div className="space-y-2">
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
                    Action
                  </Link>
                  <Link href="/genre/thriller" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    Thriller
                  </Link>
                  <Link href="/genre/horror" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    Horror
                  </Link>
                  <Link href="/genre/comedy" onClick={() => setMenuOpen(false)} className="hover:text-white">
                    Comedy
                  </Link>
                </div>
              </div>

              <div className="space-y-2">
                <p className="font-extrabold uppercase tracking-wider text-amber-400">
                  More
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

      {searchOpen && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 backdrop-blur-sm px-4 pt-12 sm:pt-20"
        >
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-zinc-950 shadow-2xl">
            <div className="flex items-center gap-3 px-4 py-3.5">
              <input
                ref={modalInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleModalKeyDown}
                placeholder="Search movies, web series, TV shows, actors..."
                autoComplete="off"
                className="flex-1 bg-transparent text-base font-medium text-white placeholder-zinc-500 focus:outline-none"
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

            {trimmedQuery.length >= 2 && (
              <div className="flex items-center gap-2 border-t border-white/10 px-4 py-2">
                {['all', 'titles', 'people'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setModalTab(tab);
                      setActiveIndex(0);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${
                      modalTab === tab
                        ? 'bg-amber-400 text-black'
                        : 'text-zinc-300 hover:bg-white/5'
                    }`}
                  >
                    {tab === 'all'
                      ? `All ${totalCount}`
                      : tab === 'titles'
                      ? `Titles ${suggestions.titles.length}`
                      : `People ${suggestions.people.length}`}
                  </button>
                ))}
              </div>
            )}

            <div className="max-h-[60vh] overflow-y-auto border-t border-white/10">
              {trimmedQuery.length < 2 ? (
                <div className="px-4 py-7 text-center space-y-3">
                  <p className="text-xs text-zinc-400">
                    Type at least 2 letters to search movies, web series &amp; celebrities.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {['Spider-Man', 'Stranger Things', 'Shah Rukh Khan', 'Pushpa'].map((sample) => (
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
                    ))}
                  </div>
                </div>
              ) : loadingSuggest && totalCount === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-zinc-400">
                  Searching for &ldquo;{trimmedQuery}&rdquo;...
                </div>
              ) : totalCount === 0 ? (
                <div className="px-4 py-8 text-center space-y-3">
                  <p className="text-xs text-zinc-400">
                    No instant matches for &ldquo;{trimmedQuery}&rdquo;.
                  </p>
                  <Link
                    href={`/search?q=${encodeURIComponent(trimmedQuery)}`}
                    onClick={() => setSearchOpen(false)}
                    className="inline-block rounded-lg bg-amber-400 px-4 py-2 text-xs font-extrabold text-black"
                  >
                    Open Full Search Page
                  </Link>
                </div>
              ) : (
                <div className="p-2 space-y-2">
                  {visibleTitles.map((item, idx) => (
                    <Link
                      key={item.id}
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      href={item.href}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        setSearchOpen(false);
                        setMenuOpen(false);
                      }}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2 ${
                        activeIndex === idx ? 'bg-amber-400/15' : 'hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="h-12 w-9 shrink-0 overflow-hidden rounded bg-zinc-800">
                        {item.poster && (
                          <img
                            src={item.poster}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-white line-clamp-1">{item.title}</p>
                        <p className="text-xs text-zinc-400">
                          {item.year || 'TBA'} • {item.type}
                          {item.rating > 0 ? ` • ★ ${Number(item.rating).toFixed(1)}` : ''}
                        </p>
                      </div>
                    </Link>
                  ))}

                  {visiblePeople.map((person, pIdx) => {
                    const flatIdx = visibleTitles.length + pIdx;
                    return (
                      <Link
                        key={`p-${person.id}`}
                        ref={(el) => {
                          itemRefs.current[flatIdx] = el;
                        }}
                        href={`/person/${toPersonSlug(person.name, person.id)}`}
                        onMouseEnter={() => setActiveIndex(flatIdx)}
                        onClick={() => {
                          setSearchOpen(false);
                          setMenuOpen(false);
                        }}
                        className={`flex items-center gap-3 rounded-xl px-3 py-2 ${
                          activeIndex === flatIdx ? 'bg-amber-400/15' : 'hover:bg-white/[0.05]'
                        }`}
                      >
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-zinc-800">
                          {person.profilePath && (
                            <img
                              src={person.profilePath}
                              alt={person.name}
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-white line-clamp-1">{person.name}</p>
                          <p className="text-xs text-zinc-400 line-clamp-1">{person.department}</p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
