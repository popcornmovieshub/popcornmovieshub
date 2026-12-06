'use client';

import { useState } from 'react';
import Link from 'next/link';

const YEARS = ['2026', '2025', '2024', '2023', '2022', '2021'];
const GENRES = [
  { slug: 'action', label: 'Action' },
  { slug: 'thriller', label: 'Thriller' },
  { slug: 'comedy', label: 'Comedy' },
  { slug: 'drama', label: 'Drama' },
  { slug: 'horror', label: 'Horror' },
  { slug: 'sci-fi', label: 'Sci-Fi' },
  { slug: 'romance', label: 'Romance' },
  { slug: 'crime', label: 'Crime' },
];

export default function Footer() {
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState({ type: '', text: '' });
  const [submittingNewsletter, setSubmittingNewsletter] = useState(false);

  async function handleNewsletterSubmit(e) {
    e.preventDefault();
    const cleanEmail = newsletterEmail.trim();
    if (!cleanEmail) return;

    setSubmittingNewsletter(true);
    setNewsletterStatus({ type: '', text: '' });

    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          source: 'footer',
          subscribed: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNewsletterStatus({
          type: 'error',
          text: data?.error || 'Could not subscribe right now.',
        });
      } else {
        setNewsletterStatus({
          type: 'success',
          text: data?.message || 'Subscribed to PopcornMoviesHub newsletter.',
        });
        setNewsletterEmail('');
      }
    } catch {
      setNewsletterStatus({
        type: 'error',
        text: 'Network error. Please try again.',
      });
    } finally {
      setSubmittingNewsletter(false);
    }
  }

  return (
    <footer className="border-t border-white/10 bg-zinc-950 text-zinc-400">
      <div className="mx-auto max-w-7xl px-4 py-12 space-y-10">
        {/* Newsletter Signup Strip */}
        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1 max-w-xl">
            <h2 className="text-base sm:text-lg font-extrabold text-white">
              Weekly Movie, OTT &amp; Release Alerts
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Get curated updates on Bollywood, Hollywood, and South Indian releases, streaming launches, and ratings.
            </p>
          </div>

          <div className="w-full lg:w-auto lg:min-w-[380px] space-y-2">
            <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Enter your email address"
                className="flex-1 rounded-xl border border-white/15 bg-zinc-950 px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-zinc-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submittingNewsletter}
                className="cursor-pointer shrink-0 rounded-xl bg-amber-400 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-zinc-950 hover:bg-amber-300 disabled:opacity-50 transition-colors"
              >
                {submittingNewsletter ? 'Saving...' : 'Subscribe'}
              </button>
            </form>
            {newsletterStatus.text && (
              <p
                className={`text-xs font-medium ${
                  newsletterStatus.type === 'error' ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {newsletterStatus.text}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-5">
          {/* Brand */}
          <div className="col-span-2 sm:col-span-3 lg:col-span-1 space-y-3">
            <Link href="/" className="inline-block rounded-lg bg-amber-400 px-3 py-1.5 text-sm font-black text-black">
              PopcornMoviesHub
            </Link>
            <p className="text-xs leading-relaxed text-zinc-400">
              Your complete entertainment guide for Bollywood, Hollywood, and South Indian movies, web series, verified ratings, episode lists, and OTT streaming updates.
            </p>
          </div>

          {/* Industries */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
              Industries
            </h3>
            <ul className="space-y-2 text-xs">
              <li><Link href="/bollywood-movies" className="hover:text-amber-400">Bollywood Movies</Link></li>
              <li><Link href="/bollywood-series" className="hover:text-amber-400">Bollywood Web Series</Link></li>
              <li><Link href="/hollywood-movies" className="hover:text-amber-400">Hollywood Movies</Link></li>
              <li><Link href="/hollywood-series" className="hover:text-amber-400">Hollywood Web Series</Link></li>
              <li><Link href="/south-movies" className="hover:text-amber-400">South Indian Cinema</Link></li>
            </ul>
          </div>

          {/* Explore & Awards */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
              Explore
            </h3>
            <ul className="space-y-2 text-xs">
              <li><Link href="/browse" className="hover:text-amber-400">Browse All</Link></li>
              <li><Link href="/upcoming" className="hover:text-amber-400">Upcoming Releases</Link></li>
              <li><Link href="/tv-shows" className="hover:text-amber-400">TV &amp; Reality Shows</Link></li>
              <li><Link href="/celebs" className="hover:text-amber-400">Celebrities</Link></li>
              <li><Link href="/awards" className="hover:text-amber-400">2026 Awards Winners</Link></li>
            </ul>
          </div>

          {/* By Year (Separate Pages) */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
              By Year
            </h3>
            <ul className="space-y-2 text-xs">
              {YEARS.map((yr) => (
                <li key={yr}>
                  <Link href={`/year/${yr}`} className="hover:text-amber-400">
                    {yr} Releases
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* By Genre (Separate Pages) */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
              By Genre
            </h3>
            <ul className="space-y-2 text-xs">
              {GENRES.map((g) => (
                <li key={g.slug}>
                  <Link href={`/genre/${g.slug}`} className="hover:text-amber-400">
                    {g.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Policy & Copyright Bar */}
        <div className="flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs sm:flex-row">
          <p className="text-zinc-500">
            &copy; {new Date().getFullYear()} PopcornMoviesHub. Metadata powered by TMDB &amp; OMDb.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/about" className="hover:text-white">About</Link>
            <Link href="/privacy" className="hover:text-white">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white">Terms</Link>
            <Link href="/disclaimer" className="hover:text-white">Disclaimer</Link>
            <Link href="/contact" className="hover:text-white">Contact</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
