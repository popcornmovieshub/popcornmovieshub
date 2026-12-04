'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseClient } from '../lib/supabaseClient';

export default function WatchlistButtons({ mediaId }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function loadStatus() {
      const { data } = await supabaseClient.auth.getUser();
      const currentUser = data?.user || null;
      setUser(currentUser);

      if (currentUser && mediaId) {
        const { data: row } = await supabaseClient
          .from('user_watchlist')
          .select('list_type')
          .eq('user_id', currentUser.id)
          .eq('media_id', mediaId)
          .maybeSingle();

        if (row?.list_type) {
          setStatus(row.list_type);
        }
      }
    }
    loadStatus();
  }, [mediaId]);

  async function toggleList(targetType) {
    if (!user) {
      router.push('/login');
      return;
    }
    if (busy || !mediaId) return;
    setBusy(true);

    try {
      if (status === targetType) {
        await supabaseClient
          .from('user_watchlist')
          .delete()
          .eq('user_id', user.id)
          .eq('media_id', mediaId);
        setStatus(null);
      } else {
        await supabaseClient.from('user_watchlist').upsert(
          {
            user_id: user.id,
            media_id: mediaId,
            list_type: targetType,
          },
          { onConflict: 'user_id,media_id' }
        );
        setStatus(targetType);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <button
        type="button"
        disabled={busy}
        onClick={() => toggleList('watchlist')}
        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
          status === 'watchlist'
            ? 'bg-amber-400 text-black'
            : 'bg-amber-400/95 text-black hover:bg-amber-300'
        }`}
      >
        {status === 'watchlist' ? (
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        ) : (
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        )}
        <span>{status === 'watchlist' ? 'In Watchlist' : 'Add to Watchlist'}</span>
      </button>

      <button
        type="button"
        disabled={busy}
        onClick={() => toggleList('watched')}
        className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors ${
          status === 'watched'
            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
            : 'border-white/15 bg-zinc-900/90 text-zinc-200 hover:border-white/30 hover:text-white'
        }`}
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        <span>{status === 'watched' ? 'Watched' : 'Mark as Watched'}</span>
      </button>
    </div>
  );
}
