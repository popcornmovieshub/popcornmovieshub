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
    <div className="flex flex-wrap gap-2.5">
      <button
        type="button"
        disabled={busy}
        onClick={() => toggleList('watchlist')}
        className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-extrabold transition-colors ${
          status === 'watchlist'
            ? 'bg-amber-400 text-black'
            : 'bg-amber-400/95 text-black hover:bg-amber-300'
        }`}
      >
        <span>{status === 'watchlist' ? '✓' : '+'}</span>
        <span>{status === 'watchlist' ? 'In Watchlist' : 'Add to Watchlist'}</span>
      </button>

      <button
        type="button"
        disabled={busy}
        onClick={() => toggleList('watched')}
        className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
          status === 'watched'
            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
            : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-emerald-500/60 hover:text-emerald-300'
        }`}
      >
        <span>✓</span>
        <span>{status === 'watched' ? 'Marked as Watched' : 'Mark as Watched'}</span>
      </button>
    </div>
  );
}
