'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function Footer() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubscribe(e) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setStatus('');

    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || 'Could not subscribe.');
      } else {
        setStatus(data.message || 'Subscribed successfully!');
        setEmail('');
      }
    } catch {
      setStatus('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <footer className="mt-16 border-t border-zinc-800 bg-zinc-950 text-zinc-300">
      <div className="mx-auto max-w-7xl px-4 py-12 space-y-12">
        {/* Newsletter Box */}
        <div className="rounded-2xl border border-amber-500/25 bg-gradient-to-r from-zinc-900 via-zinc-900 to-amber-950/20 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              Stay in the know
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Get weekly OTT streaming picks, box office winners, and must-watch movie recommendations straight to your inbox.
            </p>
          </div>

          <form onSubmit={handleSubscribe} className="w-full max-w-md space-y-2">
            <div className="flex gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-extrabold text-black hover:bg-amber-300 transition-colors disabled:opacity-50"
              >
                {submitting ? '...' : 'Subscribe'}
              </button>
            </div>
            {status && <p className="text-xs text-amber-400">{status}</p>}
          </form>
        </div>

        {/* Brand & 5 SEO Columns */}
        <div className="space-y-8">
          <div>
            <Link
              href="/"
              className="inline-block rounded-lg bg-amber-400 px-3 py-1 text-base font-black text-black"
            >
              PopcornMoviesHub
            </Link>
            <p className="mt-2.5 max-w-md text-xs sm:text-sm text-zinc-400">
              Discover verified ratings, box office collections, official trailers, OTT streaming availability, and complete celebrity filmographies across Bollywood, South Indian, and Hollywood cinema.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-5 text-xs sm:text-sm">
            {/* Column 1: Explore */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Explore
              </h3>
              <ul className="space-y-2">
                <li><Link href="/" className="hover:text-amber-400">Home</Link></li>
                <li><Link href="/movies" className="hover:text-amber-400">Movies</Link></li>
                <li><Link href="/series" className="hover:text-amber-400">Web Series</Link></li>
                <li><Link href="/indian-hits" className="hover:text-amber-400">Indian Hits</Link></li>
                <li><Link href="/celebs" className="hover:text-amber-400">Celebs &amp; Born Today</Link></li>
                <li><Link href="/awards" className="hover:text-amber-400">Awards &amp; Oscars</Link></li>
                <li><Link href="/articles" className="hover:text-amber-400">Trending News</Link></li>
              </ul>
            </div>

            {/* Column 2: By Genre */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                By Genre
              </h3>
              <ul className="space-y-2">
                <li><Link href="/browse?genre=Action" className="hover:text-amber-400">Action</Link></li>
                <li><Link href="/browse?genre=Drama" className="hover:text-amber-400">Drama</Link></li>
                <li><Link href="/browse?genre=Comedy" className="hover:text-amber-400">Comedy</Link></li>
                <li><Link href="/browse?genre=Thriller" className="hover:text-amber-400">Thriller</Link></li>
                <li><Link href="/browse?genre=Romance" className="hover:text-amber-400">Romance</Link></li>
                <li><Link href="/browse?genre=Horror" className="hover:text-amber-400">Horror</Link></li>
                <li><Link href="/browse?genre=Crime" className="hover:text-amber-400">Crime &amp; Mystery</Link></li>
              </ul>
            </div>

            {/* Column 3: By Industry */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                By Industry
              </h3>
              <ul className="space-y-2">
                <li><Link href="/indian-hits?lang=hi" className="hover:text-amber-400">Bollywood Movies</Link></li>
                <li><Link href="/indian-hits?lang=te" className="hover:text-amber-400">Telugu Cinema</Link></li>
                <li><Link href="/indian-hits?lang=ta" className="hover:text-amber-400">Tamil Cinema</Link></li>
                <li><Link href="/indian-hits?lang=south" className="hover:text-amber-400">Malayalam &amp; Kannada</Link></li>
                <li><Link href="/movies?filter=popular" className="hover:text-amber-400">Hollywood Hits</Link></li>
                <li><Link href="/watch" className="hover:text-amber-400">OTT Streaming Guide</Link></li>
              </ul>
            </div>

            {/* Column 4: By Year */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                By Year
              </h3>
              <ul className="space-y-2">
                <li><Link href="/browse?year=2027" className="hover:text-amber-400">2027 Upcoming</Link></li>
                <li><Link href="/browse?year=2026" className="hover:text-amber-400">2026 Releases</Link></li>
                <li><Link href="/browse?year=2025" className="hover:text-amber-400">2025 Releases</Link></li>
                <li><Link href="/browse?year=2024" className="hover:text-amber-400">2024 Releases</Link></li>
                <li><Link href="/browse?year=2023" className="hover:text-amber-400">2023 Releases</Link></li>
              </ul>
            </div>

            {/* Column 5: Legal & Company */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Legal &amp; Info
              </h3>
              <ul className="space-y-2">
                <li><Link href="/about" className="hover:text-amber-400">About Us</Link></li>
                <li><Link href="/privacy-policy" className="hover:text-amber-400">Privacy Policy</Link></li>
                <li><Link href="/terms" className="hover:text-amber-400">Terms &amp; Conditions</Link></li>
                <li><Link href="/dmca" className="hover:text-amber-400">Copyright / DMCA Policy</Link></li>
                <li><Link href="/contact" className="hover:text-amber-400">Contact Us</Link></li>
              </ul>
            </div>
          </div>
        </div>

        {/* Copyright & TMDB Attribution Bar */}
        <div className="border-t border-zinc-800/80 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500">
          <p>© {new Date().getFullYear()} PopcornMoviesHub. All rights reserved.</p>
          <p className="text-center sm:text-right">
            This product uses the TMDB API but is not endorsed or certified by TMDB.
          </p>
        </div>
      </div>
    </footer>
  );
}
