import { getHubCatalog } from '../../../lib/catalogQueries';
import IndustryHubClient from '../../../components/IndustryHubClient';

export const revalidate = 3600;

const QUICK_YEARS = ['2027', '2026', '2025', '2024', '2023', '2022', '2021'];

export async function generateMetadata({ params }) {
  const { year } = await params;
  const cleanYear = decodeURIComponent(String(year || '2026'));
  return {
    title: `${cleanYear} Movies & Web Series Releases — Bollywood, Hollywood & South | PopcornMoviesHub`,
    description: `Explore all ${cleanYear} Bollywood, Hollywood, and South Indian movies and web series with release dates, ratings, cast, and streaming details.`,
  };
}

export default async function YearReleasesPage({ params }) {
  const { year } = await params;
  const targetYear = Number(decodeURIComponent(String(year || '2026')));

  const allItems = await getHubCatalog({ industry: 'all', mediaType: 'all' });
  const yearItems = allItems.filter(
    (item) =>
      Number(item.release_year) === targetYear ||
      String(item.release_date || '').startsWith(`${targetYear}-`)
  );

  const quickLinks = QUICK_YEARS.map((yr) => ({
    label: yr,
    href: `/year/${yr}`,
    active: Number(yr) === targetYear,
  }));

  return (
    <IndustryHubClient
      badge={`${targetYear} Archive`}
      title={`${targetYear} Movies & Web Series Releases`}
      description={`Complete ${targetYear} release catalog across Bollywood, Hollywood, and South Indian cinema. Filter by industry, movie or web series, genre, and ratings.`}
      items={yearItems}
      mode="catalog"
      hideYearDropdown
      quickLinks={quickLinks}
    />
  );
}
