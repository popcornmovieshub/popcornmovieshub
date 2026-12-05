import { getHubCatalog } from '../../../lib/catalogQueries';
import IndustryHubClient from '../../../components/IndustryHubClient';

export const revalidate = 3600;

const GENRE_MAP = {
  action: { label: 'Action', aliases: ['action', 'action & adventure'] },
  thriller: { label: 'Thriller', aliases: ['thriller'] },
  comedy: { label: 'Comedy', aliases: ['comedy'] },
  drama: { label: 'Drama', aliases: ['drama'] },
  horror: { label: 'Horror', aliases: ['horror'] },
  'sci-fi': {
    label: 'Sci-Fi & Fantasy',
    aliases: ['science fiction', 'sci-fi', 'sci-fi & fantasy'],
  },
  romance: { label: 'Romance', aliases: ['romance'] },
  crime: { label: 'Crime & Mystery', aliases: ['crime', 'mystery'] },
  adventure: { label: 'Adventure', aliases: ['adventure', 'action & adventure'] },
  animation: { label: 'Animation', aliases: ['animation'] },
  family: { label: 'Family', aliases: ['family'] },
  documentary: { label: 'Documentary', aliases: ['documentary'] },
};

const QUICK_GENRES = [
  { slug: 'action', label: 'Action' },
  { slug: 'thriller', label: 'Thriller' },
  { slug: 'comedy', label: 'Comedy' },
  { slug: 'drama', label: 'Drama' },
  { slug: 'horror', label: 'Horror' },
  { slug: 'sci-fi', label: 'Sci-Fi' },
  { slug: 'romance', label: 'Romance' },
  { slug: 'crime', label: 'Crime' },
];

function resolveGenreInfo(rawSlug) {
  const cleanSlug = decodeURIComponent(String(rawSlug || 'action'))
    .toLowerCase()
    .trim();

  if (GENRE_MAP[cleanSlug]) {
    return { slug: cleanSlug, ...GENRE_MAP[cleanSlug] };
  }

  const formatted = cleanSlug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  return {
    slug: cleanSlug,
    label: formatted,
    aliases: [formatted.toLowerCase()],
  };
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const info = resolveGenreInfo(slug);
  return {
    title: `Best ${info.label} Movies & Web Series — Bollywood, Hollywood & South | PopcornMoviesHub`,
    description: `Browse top-rated ${info.label} movies and web series across Bollywood, Hollywood, and South Indian cinema with IMDb & TMDB scores.`,
  };
}

export default async function GenreHubPage({ params }) {
  const { slug } = await params;
  const info = resolveGenreInfo(slug);

  const allItems = await getHubCatalog({ industry: 'all', mediaType: 'all' });
  const genreItems = allItems.filter((item) =>
    (item.genres || []).some((g) => info.aliases.includes(g.toLowerCase()))
  );

  const quickLinks = QUICK_GENRES.map((qg) => ({
    label: qg.label,
    href: `/genre/${qg.slug}`,
    active: qg.slug === info.slug,
  }));

  return (
    <IndustryHubClient
      badge={`${info.label} Genre`}
      title={`Best ${info.label} Movies & Web Series`}
      description={`Explore ${info.label} movies and web series from Bollywood, Hollywood, and South Indian cinema. Filter by industry, release year, and ratings.`}
      items={genreItems}
      mode="catalog"
      hideGenreDropdown
      quickLinks={quickLinks}
    />
  );
}
