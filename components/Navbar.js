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
  const profileMenuRef = useRef(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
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
    function handleOutsideClick(e) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  async function handleSignOut() {
    await supabaseClient.auth.signOut();
    setUser(null);
    setMenuOpen(false);
    setProfileMenuOpen(false);
    router.push('/login');
    router.refresh();
  }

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
  const displayName =
    user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Account';

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-zinc-950/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3">
          {/* Left: Brand + Menu */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="shrink-0 rounded-lg bg-gradient-to-r from-amber-300 to-amber-500 px-2.5 py-1 text-xs sm:text-base font-black tracking-tight text-zinc-950 shadow-sm"
            >
              PopcornMoviesHub
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="cursor-pointer shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-900 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold text-zinc-200 hover:border-amber-400/60 hover:text-amber-400 transition-colors"
            >
              {menuOpen ? (
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              ) : (
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              )}
              <span>{menuOpen ? 'Close' : 'Menu'}</span>
            </button>
          </div>

          {/* Desktop Center Nav */}
          <nav className="hidden lg:flex items-center gap-4 text-xs font-bold text-zinc-300">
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

          {/* Desktop Inline Search Trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="cursor-pointer hidden sm:flex flex-1 max-w-xs lg:max-w-sm items-center justify-between gap-2 rounded-xl border border-white/15 bg-zinc-900/90 px-3.5 py-1.5 text-left text-xs text-zinc-400 hover:border-amber-400/60 transition-colors"
          >
            <span className="truncate">
              {trimmedQuery || 'Search movies, series, actors...'}
            </span>
            <kbd className="rounded border border-white/15 bg-zinc-950 px-1.5 py-0.5 text-[10px] font-semibold">
              Ctrl K
            </kbd>
          </button>

          {/* Right: Mobile Search + Watchlist + IMDb-style Profile Dropdown */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className="
