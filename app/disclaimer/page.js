export const metadata = {
  title: 'Disclaimer & DMCA Policy',
  description:
    'Disclaimer, TMDB API attribution notice, copyright compliance, and OTT availability notice for PopcornMoviesHub.',
  alternates: {
    canonical: '/disclaimer',
  },
};

export default function DisclaimerPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 space-y-8 text-zinc-300">
      <div className="space-y-2 border-b border-white/10 pb-6">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-400">Legal &amp; Attribution</p>
        <h1 className="text-3xl font-black text-white sm:text-4xl">Disclaimer &amp; Copyright Notice</h1>
        <p className="text-xs text-zinc-400">Last updated: December 2026</p>
      </div>

      <section className="space-y-3 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-white">1. Informational &amp; OTT Guide Purpose Only</h2>
        <p>
          PopcornMoviesHub is strictly an informational movie, web series, and OTT streaming discovery guide. We do not host, upload, stream, or distribute any copyrighted video files, movies, or TV episodes, nor do we link to unauthorized or pirated sources.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-white">2. TMDB &amp; Metadata Attribution</h2>
        <p>
          This product uses the TMDB API and public entertainment metadata sources for posters, cast credits, and release details, but is not endorsed or certified by TMDB or OMDb. All movie titles, posters, logos, and trademarks belong to their respective studios and copyright owners.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-white">3. Accuracy of Release Dates &amp; Streaming Availability</h2>
        <p>
          Release dates, runtimes, ratings, and OTT platform availability are subject to change by studios and streaming providers without prior notice. Always verify availability directly on the official streaming service.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-white">4. Copyright &amp; Removal Requests</h2>
        <p>
          If you are a copyright owner or authorized representative and believe any metadata or image displayed on PopcornMoviesHub requires correction or removal, please reach out via our Contact page with the exact URL and proof of ownership.
        </p>
      </section>
    </div>
  );
}
