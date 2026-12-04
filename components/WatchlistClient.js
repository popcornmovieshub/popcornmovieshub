'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabaseClient } from '../lib/supabaseClient';

const STORAGE_KEY = 'pmh_watchlist_v1';

function resolvePoster(raw) {
  if (!raw) return null;
  if (raw.startsWith('http')) return raw;
  return `https://image.tmdb.org/t/p/w500${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function normalizeStatus(rawStatus) {
  const s = String(rawStatus || '').toLowerCase().trim();
  if (s === 'watched' || s === 'completed' || s === 'seen') return 'watched';
  return 'watchlist';
}

function readAllLocalEntries() {
  if (typeof window === 'undefined') return [];
  const results = [];

  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || key.startsWith('sb-')) continue;

      const lowerKey = key.toLowerCase();
      if (
        key !== STORAGE_KEY &&
        !lowerKey.includes('watchlist') &&
        !lowerKey.includes('watched') &&
        !lowerKey.includes('saved')
      ) {
        continue;
      }

      const rawVal = window.localStorage.getItem(key);
      if (!rawVal) continue;

      let parsed;
      try {
        parsed = JSON.parse(rawVal);
      } catch {
        continue;
      }

      const defaultStatus =
        lowerKey.includes('watched') && !lowerKey.includes('watchlist')
          ? 'watched'
          : 'watchlist';

      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (!item) continue;
          if (typeof item === 'string' || typeof item === 'number') {
            const valStr = String(item);
            results.push({
              source: 'local',
              storageKey: key,
              lookupKey: valStr,
              id: !isNaN(Number(valStr)) ? valStr : null,
              slug: isNaN(Number(valStr)) ? valStr : null,
              status: defaultStatus,
              fallbackMedia: null,
            });
          } else if (typeof item === 'object') {
            const lookup =
              item.slug || item.media_slug || item.id || item.media_id || item.tmdb_id;
            if (!lookup) continue;
            results.push({
              source: 'local',
              storageKey: key,
              lookupKey: String(lookup),
              id: item.id || item.media_id || null,
              tmdbId: item.tmdb_id || item.tmdbId || null,
              slug: item.slug || item.media_slug || null,
              status: normalizeStatus(item.status || defaultStatus),
              fallbackMedia: item.title ? item : null,
            });
          }
        }
      } else if (parsed && typeof parsed === 'object') {
        for (const [entryKey, val] of Object.entries(parsed)) {
          if (!val) continue;
          if (typeof val === 'string') {
            results.push({
              source: 'local',
              storageKey: key,
              lookupKey: entryKey,
              id: !isNaN(Number(entryKey)) ? entryKey : null,
              slug: isNaN(Number(entryKey)) ? entryKey : null,
              status: normalizeStatus(val),
              fallbackMedia: null,
            });
          } else if (typeof val === 'object') {
            results.push({
              source: 'local',
              storageKey: key,
              lookupKey: String(val.slug || val.id || entryKey),
              id: val.id || val.media_id || (!isNaN(Number(entryKey)) ? entryKey : null),
              tmdbId: val.tmdb_id || val.tmdbId || null,
              slug: val.slug || val.media_slug || (isNaN(Number(entryKey)) ? entryKey : null),
              status: normalizeStatus(val.status || defaultStatus),
              fallbackMedia: val.title ? val : null,
            });
          }
        }
      }
    }
  } catch {}

  return results;
}

function updateLocalStorageEntry(media, nextStatusOrDelete) {
  if (typeof window === 'undefined' || !media) return;

  const targetSlug = String(media.slug || '');
  const targetId = String(media.id || '');
  const targetTmdb = String(media.tmdb_id || '');

  try {
    // 1. Update primary pmh_watchlist_v1 map
    const rawPrimary = window.localStorage.getItem(STORAGE_KEY);
    const primaryObj = rawPrimary ? JSON.parse(rawPrimary) : {};
    const key = targetSlug || targetId;

    if (key) {
      if (nextStatusOrDelete === 'DELETE') {
        delete primaryObj[key];
      } else {
        primaryObj[key] = {
          id: media.id || null,
          tmdb_id: media.tmdb_id || null,
          slug: media.slug || '',
          title: media.title || '',
          poster_path: media.poster_path || media.poster_url || null,
          media_type: media.media_type || 'movie',
          release_year: media.release_year || '',
          imdb_rating: media.imdb_rating || null,
          status: nextStatusOrDelete,
          updated_at: new Date().toISOString(),
        };
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(primaryObj));
    }

    // 2. Also sync any legacy watchlist/watched localStorage keys
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || k === STORAGE_KEY || k.startsWith('sb-')) continue;
      const lk = k.toLowerCase();
      if (!lk.includes('watchlist') && !lk.includes('watched') && !lk.includes('saved')) continue;

      const raw = window.localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw);

      const matchesItem = (x) => {
        if (!x) return false;
        if (typeof x === 'string' || typeof x === 'number') {
          const s = String(x);
          return s === targetSlug || s === targetId || (targetTmdb && s === targetTmdb);
        }
        if (typeof x === 'object') {
          return (
            (targetSlug && String(x.slug || x.media_slug) === targetSlug) ||
            (targetId && String(x.id || x.media_id) === targetId) ||
            (targetTmdb && String(x.tmdb_id || x.tmdbId) === targetTmdb)
          );
        }
        return false;
      };

      if (Array.isArray(parsed)) {
        if (nextStatusOrDelete === 'DELETE') {
          window.localStorage.setItem(k, JSON.stringify(parsed.filter((x) => !matchesItem(x))));
        } else {
          const updatedArr = parsed.map((x) =>
            matchesItem(x) && typeof x === 'object' ? { ...x, status: nextStatusOrDelete } : x
          );
          window.localStorage.setItem(k, JSON.stringify(updatedArr));
        }
      } else if (parsed && typeof parsed === 'object') {
        for (const entryKey of Object.keys(parsed)) {
          if (
            entryKey === targetSlug ||
            entryKey === targetId ||
            (targetTmdb && entryKey === targetTmdb) ||
            matchesItem(parsed[entryKey])
          ) {
            if (nextStatusOrDelete === 'DELETE') {
              delete parsed[entryKey];
            } else if (typeof parsed[entryKey] === 'object') {
              parsed[entryKey].status = nextStatusOrDelete;
            } else {
              parsed[entryKey] = nextStatusOrDelete;
            }
          }
        }
        window.localStorage.setItem(k, JSON.stringify(parsed));
      }
    }
  } catch {}
}

export default function WatchlistClient() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState([]);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'watchlist' | 'watched'
  const [busyKey, setBusyKey] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadLibrary() {
      const { data: authData } = await supabaseClient.auth.getUser();
      const currentUser = authData?.user || null;

      if (!active) return;
      setUser(currentUser);
      setAuthChecked(true);

      const localEntries = readAllLocalEntries();
      const remoteEntries = [];

      if (currentUser) {
        const candidateTables = ['watchlist', 'user_watchlist', 'watchlists', 'user_media'];
        const responses = await Promise.all(
          candidateTables.map((tbl) =>
            supabaseClient
              .from(tbl)
              .select('*')
              .eq('user_id', currentUser.id)
              .order('created_at', { ascending: false })
              .then((res) => ({ table: tbl, data: res.data || [], error: res.error }))
              .catch(() => ({ table: tbl, data: [], error: true }))
          )
        );

        for (const res of responses) {
          if (res.error || !Array.isArray(res.data)) continue;
          for (const row of res.data) {
            remoteEntries.push({
              source: 'supabase',
              tableName: res.table,
              rowId: row.id,
              id: row.media_id || row.media_item_id || row.item_id || null,
              tmdbId: row.tmdb_id || null,
              slug: row.slug || row.media_slug || null,
              status: normalizeStatus(row.status || row.list_type),
              fallbackMedia: row.title ? row : null,
            });
          }
        }
      }

      const allRawEntries = [...remoteEntries, ...localEntries];

      if (allRawEntries.length === 0) {
        if (!active) return;
        setEntries([]);
        setLoading(false);
        return;
      }

      // Collect all possible identifiers to fetch full media_items metadata
      const idsToFetch = Array.from(
        new Set(allRawEntries.map((e) => e.id).filter(Boolean))
      );
      const tmdbIdsToFetch = Array.from(
        new Set(
          allRawEntries
            .map((e) => Number(e.tmdbId || e.id))
            .filter((n) => Number.isFinite(n) && n > 0)
        )
      );
      const slugsToFetch = Array.from(
        new Set(allRawEntries.map((e) => e.slug).filter(Boolean))
      );

      const [byIdRes, byTmdbRes, bySlugRes] = await Promise.all([
        idsToFetch.length > 0
          ? supabaseClient
              .from('media_items')
              .select('*')
              .in('id', idsToFetch)
              .then((r) => r.data || [])
              .catch(() => [])
          : Promise.resolve([]),
        tmdbIdsToFetch.length > 0
          ? supabaseClient
              .from('media_items')
              .select('*')
              .in('tmdb_id', tmdbIdsToFetch)
              .then((r) => r.data || [])
              .catch(() => [])
          : Promise.resolve([]),
        slugsToFetch.length > 0
          ? supabaseClient
              .from('media_items')
              .select('*')
              .in('slug', slugsToFetch)
              .then((r) => r.data || [])
              .catch(() => [])
          : Promise.resolve([]),
      ]);

      const allMedia = [...byIdRes, ...byTmdbRes, ...bySlugRes];
      const byIdMap = new Map(allMedia.map((m) => [String(m.id), m]));
      const byTmdbMap = new Map(
        allMedia.filter((m) => m.tmdb_id).map((m) => [String(m.tmdb_id), m])
      );
      const bySlugMap = new Map(
        allMedia.filter((m) => m.slug).map((m) => [String(m.slug), m])
      );

      const dedupedMap = new Map();

      for (const raw of allRawEntries) {
        const matchedMedia =
          (raw.slug && bySlugMap.get(String(raw.slug))) ||
          (raw.id && byIdMap.get(String(raw.id))) ||
          (raw.tmdbId && byTmdbMap.get(String(raw.tmdbId))) ||
          (raw.id && byTmdbMap.get(String(raw.id))) ||
          raw.fallbackMedia ||
          null;

        if (!matchedMedia || !matchedMedia.title) continue;

        const uniqueKey = String(matchedMedia.slug || matchedMedia.id || raw.lookupKey);
        const normalizedMedia = {
          ...matchedMedia,
          slug: matchedMedia.slug || raw.slug || '',
          release_year:
            matchedMedia.release_year ||
            (matchedMedia.release_date ? String(matchedMedia.release_date).slice(0, 4) : ''),
          imdb_rating:
            matchedMedia.imdb_rating ||
            matchedMedia.tmdb_rating ||
            matchedMedia.vote_average ||
            matchedMedia.rating ||
            null,
        };

        if (!dedupedMap.has(uniqueKey)) {
          dedupedMap.set(uniqueKey, {
            uniqueKey,
            status: raw.status,
            remoteRefs:
              raw.source === 'supabase' && raw.rowId
                ? [{ tableName: raw.tableName, rowId: raw.rowId }]
                : [],
            media: normalizedMedia,
          });
        } else {
          const existing = dedupedMap.get(uniqueKey);
          if (raw.source === 'supabase' && raw.rowId) {
            existing.remoteRefs.push({ tableName: raw.tableName, rowId: raw.rowId });
            existing.status = raw.status;
          }
        }
      }

      if (!active) return;
      setEntries(Array.from(dedupedMap.values()));
      setLoading(false);
    }

    loadLibrary();

    return () => {
      active = false;
    };
  }, []);

  async function handleToggleStatus(entry) {
    const nextStatus = entry.status === 'watched' ? 'watchlist' : 'watched';
    setBusyKey(entry.uniqueKey);

    updateLocalStorageEntry(entry.media, nextStatus);

    if (entry.remoteRefs.length > 0) {
      await Promise.all(
        entry.remoteRefs.map((ref) =>
          supabaseClient
            .from(ref.tableName)
            .update({ status: nextStatus })
            .eq('id', ref.rowId)
        )
      );
    }

    setEntries((prev) =>
      prev.map((item) =>
        item.uniqueKey === entry.uniqueKey ? { ...item, status: nextStatus } : item
      )
    );
    setBusyKey(null);
  }

  async function handleRemove(entry) {
    setBusyKey(entry.uniqueKey);

    updateLocalStorageEntry(entry.media, 'DELETE');

    if (entry.remoteRefs.length > 0) {
      await Promise.all(
        entry.remoteRefs.map((ref) =>
          supabaseClient.from(ref.tableName).delete().eq('id', ref.rowId)
        )
      );
    }

    setEntries((prev) => prev.filter((item) => item.uniqueKey !== entry.uniqueKey));
    setBusyKey(null);
  }

  if (!authChecked || loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-zinc-400">
        Loading your watchlist...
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
              {user ? `Signed in as ${user.email}` : 'Saved on this browser — sign in to sync across devices'}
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
            const isDisabled = busyKey === entry.uniqueKey;
            const href = item.slug ? `/title/${item.slug}` : `/search?q=${encodeURIComponent(item.title)}`;

            return (
              <div
                key={entry.uniqueKey}
                className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900/70 flex flex-col justify-between"
              >
                <Link href={href} className="block">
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
                    onClick={() => handleRemove(entry)}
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
