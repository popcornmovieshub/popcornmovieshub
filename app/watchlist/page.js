'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabaseClient } from '../../lib/supabaseClient';

export default function WatchlistPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [items, setItems] = useState([]);
  const [tab, setTab] = useState('watchlist');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadUserList() {
      const { data: authData } = await supabaseClient.auth.getUser();
      if (!authData?.user) {
        router.push('/login');
        return;
      }
      setUser(authData.user);

      const { data } = await supabaseClient
        .from('user_watchlist')
        .select('id, list_type, created_at, media_items(*)')
        .eq('user_id', authData.user.id)
        .order('created_at', { ascending: false });

      setItems(data || []);
      setLoading(false);
    }
    loadUserList();
  }, [router]);

  async function handleRemove(id) {
    await supabaseClient.from('user_watchlist').delete().eq('id', id);
    setItems((prev) => prev.filter((row) => row.id !== id));
  }

  async function handleSwitchStatus(row) {
    const nextType = row.list_type === 'watchlist' ? 'watched' : 'watchlist';
    await supabaseClient
      .from('user_watchlist')
      .update({ list_type: nextType })
      .eq('id', row.id);
    setItems((prev) =>
      prev.map((item) => (item.id === row.id ? { ...item, list_type: nextType } : item))
    );
  }

  async function handleSignOut() {
    await supabaseClient.auth.signOut();
    router.push('/');
    router.refresh();
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-zinc-400">
        Loading your Watchlist...
      </div>
    );
  }

  const filtered = items.filter((row) => row.list_type === tab && row.media_items);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            My Watchlist &amp; Watched History
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Signed in as {user?.user_metadata?.full_name || user?.email}
          </p>
        </div>

        <button
          onClick={handleSignOut}
          className="self-start sm:self-auto rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-red-500 hover:text-red-400"
        >
          Sign Out
        </button>
      </div>

      <div className="flex gap-3">
        <button
          onClick={() => setTab('watchlist')}
          className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold ${
            tab === 'watchlist'
              ? 'bg-amber-500 text-black'
              : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
          }`}
        >
          Watchlist ({items.filter((i) => i.list_type === 'watchlist').length})
        </button>
        <button
          onClick={() => setTab('watched')}
          className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold ${
            tab === 'watched'
              ? 'bg-emerald-500 text-black'
              : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
          }`}
        >
          ✓ Marked as Watched ({items.filter((i) => i.list_type === 'watched').length})
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-10 text-center space-y-3">
          <p className="text-base font-semibold text-white">
            {tab === 'watchlist'
              ? 'Your Watchlist is empty.'
              : 'You have not marked any titles as Watched yet.'}
          </p>
          <Link
            href="/browse"
            className="inline-block rounded-xl bg-amber-500 px-5 py-2 text-xs font-bold text-black"
          >
            Explore Movies &amp; Series
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filtered.map((row) => {
            const m = row.media_items;
            return (
              <div
                key={row.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/80 overflow-hidden flex flex-col justify-between"
              >
                <Link href={`/title/${m.slug}`} className="block">
                  <div className="aspect-[2/3] bg-zinc-800 overflow-hidden">
                    {m.poster_url ? (
                      <img
                        src={m.poster_url}
                        alt={m.title}
                        className="h-full w-full object-cover hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-xs text-zinc-500 p-2 text-center">
                        {m.title}
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <h2 className="text-sm font-bold text-white line-clamp-1">{m.title}</h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {m.release_year || ''} • ★ {m.imdb_rating || m.tmdb_rating || 'NR'}
                    </p>
                  </div>
                </Link>

                <div className="px-3 pb-3 flex gap-1.5">
                  <button
                    onClick={() => handleSwitchStatus(row)}
                    className="flex-1 rounded-lg bg-zinc-800 py-1.5 text-[11px] font-semibold text-amber-400 hover:bg-zinc-700"
                  >
                    {row.list_type === 'watchlist' ? '✓ Mark Watched' : '+ Watchlist'}
                  </button>
                  <button
                    onClick={() => handleRemove(row.id)}
                    className="rounded-lg bg-zinc-800 px-2.5 py-1.5 text-[11px] font-semibold text-red-400 hover:bg-zinc-700"
                  >
                    ✕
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
