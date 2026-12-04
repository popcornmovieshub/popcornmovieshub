'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabaseClient } from '../lib/supabaseClient';

function resolvePoster(raw) {
  if (!raw) return null;
  if (raw.startsWith('http')) return raw;
  return `https://image.tmdb.org/t/p/w500${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function normalizeStatus(rawStatus) {
  const s = String(rawStatus || '').toLowerCase().trim();
  if (s === 'watched' || s === 'completed') return 'watched';
  return 'watchlist';
}

export default function WatchlistClient() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tableName, setTableName] = useState('watchlist');
  const [entries, setEntries] = useState([]);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'watchlist' | 'watched'
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadUserWatchlist() {
      const { data: authData } = await supabaseClient.auth.getUser();
      const currentUser = authData?.user || null;

      if (!active) return;
      setUser(currentUser);
      setAuthChecked(true);

      if (!currentUser) {
        setLoading(false);
        return;
      }

      // Try primary 'watchlist' table first, fallback to 'user_watchlist' if needed
      let activeTable = 'watchlist';
      let { data: rows, error } = await supabaseClient
        .from('watchlist')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false });

      if (error) {
        const fallback = await supabaseClient
          .from('user_watchlist')
          .select('*')
          .eq('user_id', currentUser.id)
          .order('created_at', { ascending: false });
        rows = fallback.data || [];
        activeTable = 'user_watchlist';
      }

      if (!active) return;
      setTableName(activeTable);

      const savedRows = Array.isArray(rows) ? rows : [];
      if (savedRows.length === 0) {
        setEntries([]);
        setLoading(false);
        return;
      }

      // Collect media IDs or slugs to fetch full metadata from media_items
      const mediaIds = Array.from(
        new Set(
          savedRows
            .map((r) => r.media_id || r.media_item_id || r.item_id)
            .filter(Boolean)
        )
      );
      const mediaSlugs = Array.from(
        new Set(savedRows.map((r) => r.slug || r.media_slug).filter(Boolean))
      );

      let mediaRows = [];
      if (mediaIds.length > 0) {
        const { data: byId } = await supabaseClient
          .from('media_items')
          .select('*')
          .in('id', mediaIds);
        mediaRows = byId || [];
      } else if (mediaSlugs.length > 0) {
        const { data: bySlug } = await supabaseClient
          .from('media_items')
          .select('*')
          .in('slug', mediaSlugs);
        mediaRows = bySlug || [];
      }

      const mediaById = new Map(mediaRows.map((m) => [String(m.id), m]));
      const mediaBySlug = new Map(mediaRows.map((m) => [String(m.slug), m]));

      const merged = savedRows
        .map((row) => {
          const mId = row.media_id || row.media_item_id || row.item_id;
          const mSlug = row.slug || row.media_slug;
          const media =
            (mId && mediaById.get(String(mId))) ||
            (mSlug && mediaBySlug.get(String(mSlug))) ||
            null;

          if (!media) return null;

          return {
            rowId: row.id,
            status: normalizeStatus(row.status || row.list_type),
            createdAt: row.created_at,
            media: {
              ...media,
              release_year:
                media.release_year ||
                (media.release_date ? String(media.release_date).slice(0, 4) : ''),
              imdb_rating:
                media.imdb_rating ||
                media.tmdb_rating ||
                media.vote_average ||
                media.rating ||
                null,
            },
          };
        })
        .filter(Boolean);

      if (!active) return;
      setEntries(merged);
      setLoading(false);
    }

    loadUserWatchlist();

    return () => {
      active = false;
    };
  }, []);

  async function handleToggleStatus(entry) {
    const nextStatus = entry.status === 'watched' ? 'watchlist' : 'watched';
    setBusyId(entry.rowId);

    const { error } = await supabaseClient
      .from(tableName)
      .update({ status: nextStatus })
      .eq('id', entry.rowId);

    if (!error) {
      setEntries((prev) =>
        prev.map((item) =>
          item.rowId === entry.rowId ? { ...item, status: nextStatus } : item
        )
      );
    }
    setBusyId(null);
  }

  async function handleRemove(rowId) {
    setBusyId(rowId);

    const { error } = await supabaseClient
      .from(tableName)
      .delete()
      .eq('id', rowId);

    if (!error) {
      setEntries((prev) => prev.filter((item) => item.rowId !== rowId));
    }
    setBusyId(null);
  }

  if (!authChecked || loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-zinc-400">
        Loading your watchlist...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <div className="rounded-2xl border border-white/10 bg-zinc-900/70 p-8 sm:p-10 text-center space-y-4">
          <span className="inline-block rounded-md bg-amber-400 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide text-black">
            Personal Watchlist
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            Sign in to track Movies &amp; Web Series
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto">
            Save upcoming 2026 releases to your watchlist, mark titles as watched, and access your list from any device.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/login"
              className="rounded-xl bg-amber-400 px-6 py-2.5 text-xs sm:text-sm font-extrabold text-black hover:bg-amber-300"
            >
              Sign In
            </Link>
            <Link
              href="/movies"
              className="rounded-xl border border-white/15 bg-zinc-950 px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:border-amber-400"
            >
              Browse Movies
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const wantToWatchCount = entries.filter((e) => e.status === 'watchlist').length;
  const watchedCount = entries.filter((e) => e.status === 'watched').length;

  const filteredEntries =
    activeTab === 'watchlist'
      ? entries.filter((e) => e.status === 'watchlist')
      : activeTab === 'watched'
      ? entries.filter((e) => e.status === 'watched')
      : entries;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10 pb-16 space-y-8">
      {/* Header */}
      <section className="rounded-2xl border border-white/10 bg-zinc-900/70 p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-block rounded-md bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wide text-black">
              My Library
            </span>
            <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              Watchlist &amp; Watched History
            </h1>
            <p className="text-xs text-zinc-400">
              Signed in as {user.email}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-white/10 bg-zinc-950 px-4 py-2.5 text-center">
              <p className="text-lg font-black text-amber-400">{wantToWatchCount}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                To Watch
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-zinc-950 px-4 py-2.5 text-center">
              <p className="text-lg font-black text-emerald-400">{watchedCount}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Watched
              </p>
            </div>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
              activeTab === 'all'
                ? 'bg-amber-400 text-black'
                : 'border border-white/10 bg-zinc-950 text-zinc-300 hover:border-white/25'
            }`}
          >
            All Saved ({entries.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('watchlist')}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
              activeTab === 'watchlist'
                ? 'bg-amber-400 text-black'
                : 'border border-white/10 bg-zinc-950 text-zinc-300 hover:border-white/25'
            }`}
          >
            Want to Watch ({wantToWatchCount})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('watched')}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
              activeTab === 'watched'
                ? 'bg-amber-400 text-black'
                : 'border border-white/10 bg-zinc-950 text-zinc-300 hover:border-white/25'
            }`}
          >
            Watched ({watchedCount})
          </button>
        </div>
      </section>

      {/* Empty State */}
      {filteredEntries.length === 0 ? (
        <section className="rounded-2xl border border-white/10 bg-zinc-900/60 p-10 text-center space-y-4">
          <h2 className="text-lg font-bold text-white">
            {entries.length === 0
              ? 'Your watchlist is empty'
              : 'No titles in this tab yet'}
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto">
            Open any movie, web series, or TV show page and click Add to Watchlist or Mark as Watched to build your collection.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <Link
              href="/movies"
              className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-black hover:bg-amber-300"
            >
              Explore Movies
            </Link>
            <Link
              href="/series"
              className="rounded-xl border border-white/15 bg-zinc-950 px-4 py-2 text-xs font-bold text-white hover:border-amber-400"
            >
              Explore Web Series
            </Link>
          </div>
        </section>
      ) : (
        /* Saved Titles Grid */
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
          {filteredEntries.map((entry) => {
            const item = entry.media;
            const poster = resolvePoster(item.poster_url || item.poster_path);
            const isWatched = entry.status === 'watched';
            const isDisabled = busyId === entry.rowId;

            return (
              <div
                key={entry.rowId}
                className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900/70 flex flex-col justify-between"
              >
                <Link href={`/title/${item.slug}`} className="block">
                  <div className="relative aspect-[2/3] overflow-hidden bg-zinc-800">
                    {poster ? (
                      <img
                        src={poster}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs text-zinc-500">
                        {item.title}
                      </div>
                    )}

                    {item.imdb_rating > 0 && (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/85 px-2 py-0.5 text-xs font-bold text-amber-400">
                        <svg className="h-3 w-3 fill-amber-400" viewBox="0 0 24 24">
                          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                        </svg>
                        {Number(item.imdb_rating).toFixed(1)}
                      </span>
                    )}

                    <span
                      className={`absolute bottom-2 left-2 rounded px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                        isWatched
                          ? 'bg-emerald-500/90 text-black'
                          : 'bg-amber-400/95 text-black'
                      }`}
                    >
                      {isWatched ? 'Watched' : 'To Watch'}
                    </span>
                  </div>

                  <div className="p-3 pb-2 space-y-1">
                    <h2 className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 line-clamp-1">
                      {item.title}
                    </h2>
                    <p className="text-[11px] text-zinc-400">
                      {item.release_year || 'TBA'} •{' '}
                      {String(item.media_type || '').toLowerCase() === 'tv'
                        ? 'Series'
                        : 'Movie'}
                    </p>
                  </div>
                </Link>

                {/* Quick Status & Remove Controls */}
                <div className="flex items-center gap-1.5 px-3 pb-3 pt-1">
                  <button
                    type="button"
                    disabled={isDisabled}
                    onClick={() => handleToggleStatus(entry)}
                    className="flex-1 rounded-lg border border-white/15 bg-zinc-950 py-1.5 text-[11px] font-bold text-zinc-200 hover:border-amber-400 hover:text-amber-400 disabled:opacity-50 transition-colors"
                  >
                    {isWatched ? 'Move to Watchlist' : 'Mark Watched'}
                  </button>

                  <button
                    type="button"
                    disabled={isDisabled}
                    onClick={() => handleRemove(entry.rowId)}
                    aria-label="Remove from list"
                    title="Remove"
                    className="rounded-lg border border-white/15 bg-zinc-950 p-1.5 text-zinc-400 hover:border-rose-500/50 hover:text-rose-400 disabled:opacity-50 transition-colors"
                  >
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                      <path d="M10 11v6" />
                      <path d="M14 11v6" />
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
