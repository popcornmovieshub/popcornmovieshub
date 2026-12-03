export const metadata = {
  title: 'About Us',
  description: 'Learn about PopcornMoviesHub, our mission, and how we organize verified movie, web series, box office, and OTT streaming data.',
  alternates: { canonical: 'https://popcornmovieshub.vercel.app/about' },
  robots: { index: true, follow: true },
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 space-y-6 text-zinc-300">
      <h1 className="text-3xl font-extrabold text-white">About PopcornMoviesHub</h1>
      <p className="leading-relaxed">
        <strong>PopcornMoviesHub</strong> is an entertainment discovery and cinema database built for movie lovers across India and around the world. Our goal is to help viewers quickly decide what to watch next with verified ratings, official trailers, box office performance, cast filmographies, and OTT streaming availability.
      </p>
      <h2 className="text-xl font-bold text-white pt-2">What We Offer</h2>
      <ul className="list-disc pl-6 space-y-2">
        <li>Comprehensive database of Bollywood, South Indian (Telugu, Tamil, Malayalam, Kannada), and Hollywood movies and web series.</li>
        <li>Official YouTube trailers, teaser clips, and photo galleries on every title page.</li>
        <li>Verified OTT streaming guide showing where titles are available in India (Netflix, Prime Video, JioHotstar, SonyLIV, ZEE5, and more).</li>
        <li>Complete celebrity profiles with biographies, awards, and full career filmographies.</li>
        <li>Personal Watchlist, Watched history, and spam-free community reviews.</li>
      </ul>
      <h2 className="text-xl font-bold text-white pt-2">Data Sources &amp; Editorial Standards</h2>
      <p className="leading-relaxed">
        Metadata, release schedules, and imagery on PopcornMoviesHub are powered by licensed public APIs including The Movie Database (TMDB) and OMDb, enriched with structured editorial insights and automated updates. We do not host, upload, or distribute any copyrighted video files.
      </p>
    </div>
  );
}
