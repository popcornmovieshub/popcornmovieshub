export const metadata = {
  title: 'About Us',
  description:
    'Learn about PopcornMoviesHub — a curated entertainment catalog and OTT streaming guide for Bollywood, Hollywood, and South Indian cinema.',
  alternates: {
    canonical: '/about',
  },
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 space-y-8 text-zinc-300">
      <div className="space-y-2 border-b border-white/10 pb-6">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-400">About</p>
        <h1 className="text-3xl font-black text-white sm:text-4xl">About PopcornMoviesHub</h1>
      </div>

      <section className="space-y-4 text-sm leading-relaxed">
        <p>
          PopcornMoviesHub is a modern entertainment discovery guide built for film and web series fans across Bollywood, Hollywood, and South Indian cinema (Tamil, Telugu, Malayalam, and Kannada).
        </p>
        <p>
          Our goal is to help viewers quickly find verified release dates, ratings, cast and crew profiles, episode breakdowns, trailers, and official OTT streaming platforms in one clean, mobile-friendly place—without clutter or misleading links.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3 pt-2">
        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 space-y-1.5">
          <h2 className="text-sm font-extrabold text-white">Multi-Industry Catalog</h2>
          <p className="text-xs text-zinc-400">
            Dedicated coverage for Bollywood, Hollywood, South Indian releases, and global web series.
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 space-y-1.5">
          <h2 className="text-sm font-extrabold text-white">Instant Watchlist</h2>
          <p className="text-xs text-zinc-400">
            Save titles directly in your browser with zero login or sign-up friction.
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5 space-y-1.5">
          <h2 className="text-sm font-extrabold text-white">Official OTT Focus</h2>
          <p className="text-xs text-zinc-400">
            Clear streaming platform tracking so you always know where to watch legally.
          </p>
        </div>
      </section>
    </div>
  );
}
