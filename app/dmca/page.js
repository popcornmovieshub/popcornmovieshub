export const metadata = {
  title: 'Copyright & DMCA Policy',
  description: 'Copyright disclaimer, TMDB API attribution, and DMCA takedown procedure for PopcornMoviesHub.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/dmca' },
  robots: { index: true, follow: true },
};

export default function DmcaPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 space-y-6 text-zinc-300">
      <h1 className="text-3xl font-extrabold text-white">Copyright Disclaimer &amp; DMCA Policy</h1>
      <p className="leading-relaxed">
        <strong>PopcornMoviesHub</strong> respects the intellectual property rights of studios, filmmakers, distributors, and content creators worldwide.
      </p>
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-200">
        <strong>Strict No-Piracy Notice:</strong> PopcornMoviesHub does NOT host, upload, store, stream, or provide download links for any full movies, TV episodes, or copyrighted video files. Every video on our site is an official promotional trailer embedded directly from official YouTube channels.
      </div>
      <h2 className="text-xl font-bold text-white pt-2">API &amp; Media Attribution</h2>
      <p className="leading-relaxed">
        Movie and television metadata, posters, and celebrity portraits are retrieved via official public APIs provided by The Movie Database (TMDB) and OMDb. This product uses the TMDB API but is not endorsed or certified by TMDB.
      </p>
      <h2 className="text-xl font-bold text-white pt-2">Submitting a Copyright Takedown Notice</h2>
      <p className="leading-relaxed">
        If you are a copyright owner or authorized agent and believe that any metadata or promotional image displayed on PopcornMoviesHub infringes your copyright, please reach out via our Contact page with the exact URL and proof of ownership. Valid requests are reviewed and processed within 48 hours.
      </p>
    </div>
  );
}
