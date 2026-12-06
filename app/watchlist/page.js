'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabaseClient } from '../../lib/supabaseClient';
import WatchlistClient from '../../components/WatchlistClient';

export default function WatchlistPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    supabaseClient.auth.getUser().then(({ data }) => {
      if (!active) return;
      setUser(data?.user || null);
      setLoading(false);
    });

    const { data: listener } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user || null);
      setLoading(false);
    });

    return () => {
      active = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-xs sm:text-sm text-zinc-400">
        Checking your account session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-3xl border border-white/10 bg-zinc-900/80 p-6 sm:p-8 text-center space-y-4 shadow-2xl">
          <span className="inline-block rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
            Account Required
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-white">
            Sign In to View Your Watchlist &amp; History
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
            Your saved watchlist, watched history, and profile preferences are private to your account. Sign in to access them across devices.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-zinc-950 hover:bg-amber-300 transition-colors"
            >
              Sign In / Create Account
            </Link>
            <Link
              href="/browse"
              className="rounded-xl border border-white/15 bg-zinc-950 px-5 py-2.5 text-xs sm:text-sm font-bold text-zinc-200 hover:border-amber-400/60 hover:text-amber-400 transition-colors"
            >
              Browse Catalog
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <WatchlistClient />;
}
