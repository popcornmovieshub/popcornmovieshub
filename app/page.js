import Link from 'next/link';
import { getHomeData } from '../lib/supabase';
import { buildItemListSchema, SITE_NAME } from '../lib/seo';
import MediaCard from '../components/MediaCard';

export const dynamic = 'force-dynamic';

export const metadata = {
  alternates: {
    canonical: 'https://popcornmovieshub.vercel.app',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
};

function SectionRow({ title, subtitle, href, items }) {
  if (!items || items.length === 0) return null;
  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">{title}</h2>
          {subtitle && <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">{subtitle}</p>}
        </div>
        {href && (
          <Link
            href={href}
            className="shrink-0 text-xs sm:text-sm font-semibold text-amber-400 hover:text-amber-300"
          >
            View All →
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {items.map((item) => (
          <MediaCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}

export default async function HomePage() {
  const { trending, recent, indian, inTheatres, upcoming } = await getHomeData();
  const listSchema = buildItemListSchema(trending, `${SITE_NAME} Trending Movies & Web Series`);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(listSchema) }}
      />

      <section className="rounded-3xl border border-zinc-800 bg-gradient-to-br from-zinc-900 via-zinc-950 to-amber-950/20 p-6 sm:p-10">
        <div className="max-w-2xl space-y-4">
          <span className="inline-block rounded-full bg-amber-500/15 border border-amber-500/30 px-3 py-1 text-xs font-semibold text-amber-400">
            Updated Automatically Every 6 Hours
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Every Movie &amp; Web Series — Ratings, OTT Platforms, Cast &amp; Trailers
          </h1>
          <p className="text-sm sm:text-base text-zinc-300">
            Explore trending Bollywood, South Indian, and Hollywood releases with verified IMDb scores, streaming availability in India, and official trailers.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/browse?lang=indian"
              className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-black hover:bg-amber-400 transition-colors"
            >
              Explore Indian Hits
            </Link>
            <Link
              href="/browse"
              className="rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:border-zinc-500 transition-colors"
            >
              Browse Full Catalog
            </Link>
          </div>
        </div>
      </section>

      <SectionRow
        title="Trending Today"
        subtitle="Most popular movies and web series right now"
        href="/browse"
        items={trending}
      />

      <SectionRow
        title="Recently Added"
        subtitle="Latest movies & web series added to our database"
        href="/browse"
        items={recent}
      />

      <SectionRow
        title="Bollywood & South Indian Hits"
        subtitle="Hindi, Tamil, Telugu, Malayalam, Kannada & Punjabi titles"
        href="/browse?lang=indian"
        items={indian}
      />

      <SectionRow
        title="Now In Theatres"
        subtitle="Currently playing in cinemas across India"
        href="/browse?type=movie"
        items={inTheatres}
      />

      <SectionRow
        title="Upcoming Releases"
        subtitle="Movies releasing soon — watch trailers & check dates"
        href="/browse?type=movie"
        items={upcoming}
      />
    </div>
  );
}
