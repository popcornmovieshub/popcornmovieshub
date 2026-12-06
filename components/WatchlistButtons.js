'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseClient } from '../lib/supabaseClient';

export default function WatchlistButtons(props) {
  const router = useRouter();
  const itemObj = props.item || {};
  const mediaId = props.mediaId ?? props.id ?? itemObj.id ?? null;
  const tmdbId = props.tmdbId ?? props.tmdb_id ?? itemObj.tmdb_id ?? null;
  const slug = String(props.slug ?? itemObj.slug ?? '');

  const [status, setStatus] = useState(null); // null | 'watchlist' | 'watched'
  const [user, setUser] = useState(null);
  const [remoteRowId, setRemoteRowId] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadRemoteStatus(currentUser) {
      if (!active) return;
      setUser(currentUser);
      setStatus(null);
      setRemoteRowId(null);

      if (!currentUser || (!mediaId && !slug)) return;

      let query = supabaseClient
        .from('watchlist')
        .select('id, status')
        .eq('user_id', currentUser.id);

      if (mediaId) {
        query = query.eq('media_id', mediaId);
      } else {
        query = query.eq('slug', slug);
      }

      const { data: rows } = await query.limit(1);
      if (!active) return;

      if (rows && rows.length > 0) {
        setRemoteRowId(rows[0].id);
        setStatus(rows[0].status === 'watched' ? 'watched' : 'watchlist');
      }
    }

    supabaseClient.auth.getUser().then(({ data }) => {
      loadRemoteStatus(data?.user || null);
    });

    const { data: listener } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      loadRemoteStatus(session?.user || null);
    });

    return () => {
      active = false;
      listener?.subscription?.unsubscribe();
    };
  }, [mediaId, slug]);

  async function handleSelect(targetStatus) {
    if (busy) return;

    if (!user) {
      router.push('/login');
      return;
    }

    setBusy(true);
    const nextStatus = status === targetStatus ? null : targetStatus;

    try {
      if (!nextStatus) {
        if (remoteRowId) {
          await supabaseClient.from('watchlist').delete().eq('id', remoteRowId);
          setRemoteRowId(null);
        } else if (mediaId) {
          await supabaseClient
            .from('watchlist')
            .delete()
            .eq('user_id', user.id)
            .eq('media_id', mediaId);
        }
      } else if (remoteRowId) {
        await supabaseClient
          .from('watchlist')
          .update({ status: nextStatus })
          .eq('id', remoteRowId);
      } else {
        const { data: inserted } = await supabaseClient
          .from('watchlist')
          .insert({
            user_id: user.id,
            media_id: mediaId,
            tmdb_id: tmdbId,
            slug,
            status: nextStatus,
          })
          .select('id')
          .single();

        if (inserted?.id) {
          setRemoteRowId(inserted.id);
        }
      }

      setStatus(nextStatus);
    } finally {
      setBusy(false);
    }
  }

  const inWatchlist = status === 'watchlist';
  const isWatched = status === 'watched';

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={busy}
        onClick={() => handleSelect('watchlist')}
        className={`cursor-pointer inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-extrabold transition-colors ${
          inWatchlist
            ? 'bg-amber-400 text-black'
            : 'border border-white/15 bg-zinc-900 text-white hover:border-amber-400/60 hover:text-amber-400'
        }`}
      >
        {inWatchlist ? (
          <>
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            <span>In Watchlist</span>
          </>
        ) : (
          <>
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <span>Add to Watchlist</span>
          </>
        )}
      </button>

      <button
        type="button"
        disabled={busy}
        onClick={() => handleSelect('watched')}
        className={`cursor-pointer inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
          isWatched
            ? 'bg-emerald-500 text-black font-extrabold'
            : 'border border-white/15 bg-zinc-900 text-zinc-200 hover:border-emerald-400/60 hover:text-emerald-400'
        }`}
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        <span>{isWatched ? 'Watched' : 'Mark as Watched'}</span>
      </button>
    </div>
  );
}
