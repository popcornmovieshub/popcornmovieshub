export const metadata = {
  title: 'Terms & Conditions',
  description: 'Terms and Conditions governing the use of PopcornMoviesHub website, user reviews, and account features.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/terms' },
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 space-y-6 text-zinc-300">
      <h1 className="text-3xl font-extrabold text-white">Terms &amp; Conditions</h1>
      <p className="text-xs text-zinc-400">Last Updated: December 2026</p>
      <p className="leading-relaxed">
        By accessing and using <strong>PopcornMoviesHub</strong>, you agree to comply with and be bound by the following Terms and Conditions.
      </p>
      <h2 className="text-xl font-bold text-white pt-2">1. Informational Purpose Only</h2>
      <p className="leading-relaxed">
        All ratings, box office figures, release dates, and OTT availability listings are provided for general informational and entertainment discovery purposes. While we update data automatically on a daily basis, release schedules and streaming rights may change without prior notice.
      </p>
      <h2 className="text-xl font-bold text-white pt-2">2. User Reviews &amp; Anti-Spam Rules</h2>
      <p className="leading-relaxed">
        Registered users may submit original ratings and reviews. Posting external URLs, promotional links, pirated streaming domains, hate speech, or abusive content is strictly prohibited and automatically blocked. We reserve the right to remove violating reviews or suspend accounts.
      </p>
      <h2 className="text-xl font-bold text-white pt-2">3. Intellectual Property</h2>
      <p className="leading-relaxed">
        All movie posters, backdrops, trailers, and trademarks belong to their respective studios and copyright owners. Website layout, original editorial summaries, and compiled data structures belong to PopcornMoviesHub.
      </p>
    </div>
  );
}
