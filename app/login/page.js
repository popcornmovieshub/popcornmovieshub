'use client';

import Link from 'next/link';
import AccountProfileSection from '../../components/AccountProfileSection';

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:py-14 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white">
            Account &amp; Profile
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
            Sign in with your email and password, manage your profile, or update newsletter alerts.
          </p>
        </div>

        <Link
          href="/watchlist"
          className="rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2 text-xs font-bold text-zinc-200 hover:border-amber-400/60 hover:text-amber-400 transition-colors"
        >
          Go to Watchlist
        </Link>
      </div>

      <AccountProfileSection />
    </div>
  );
}
