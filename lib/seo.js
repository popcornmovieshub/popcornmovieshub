import { getTmdbImage } from './supabase';

export const SITE_NAME = 'PopcornMoviesHub';
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || 'https://popcornmovieshub.vercel.app';

export function buildTitleMetadata(item) {
  const year = item.release_year || 'Upcoming';
  const typeLabel = item.media_type === 'tv' ? 'Web Series' : 'Movie';
  const ottNames = (item.ott_providers || [])
    .map((p) => p.provider_name)
    .join(', ');

  const title = `${item.title} (${year}) ${typeLabel} – Cast, Story, Rating, OTT & Trailer | ${SITE_NAME}`;

  const ratingPart = item.imdb_rating
    ? `IMDb ${item.imdb_rating}/10.`
    : item.tmdb_rating > 0
      ? `Rating ${item.tmdb_rating}/10.`
      : '';

  const ottPart = ottNames ? `Watch on ${ottNames}.` : '';
  const summary = (item.overview || '').slice(0, 110);
  const description = `${item.title} (${year}) ${typeLabel}: ${summary} ${ratingPart} ${ottPart}`.trim();

  const poster = getTmdbImage(item.backdrop_path || item.poster_path, 'w780');

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/title/${item.slug}`,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/title/${item.slug}`,
      siteName: SITE_NAME,
      type: item.media_type === 'tv' ? 'video.tv_show' : 'video.movie',
      images: poster ? [{ url: poster }] : [],
    },
  };
}

export function buildTitleFaqs(item) {
  const year = item.release_year || 'soon';
  const typeLabel = item.media_type === 'tv' ? 'web series' : 'movie';
  const ottNames = (item.ott_providers || []).map((p) => p.provider_name);
  const castNames = (item.cast_members || [])
    .slice(0, 5)
    .map((c) => c.name)
    .join(', ');

  return [
    {
      question: `Where can I watch ${item.title} (${year}) online on OTT?`,
      answer:
        ottNames.length > 0
          ? `${item.title} is currently available to stream in India on ${ottNames.join(', ')}.`
          : `${item.title} is currently not listed on major subscription OTT platforms in India or is running in theatres.`,
    },
    {
      question: `What is the release date of ${item.title}?`,
      answer: item.release_date
        ? `${item.title} was released on ${item.release_date}.`
        : `The official release date of ${item.title} is yet to be announced.`,
    },
    {
      question: `Who is in the cast of ${item.title}?`,
      answer: castNames
        ? `The main cast of ${item.title} includes ${castNames}${item.director?.name ? `, directed by ${item.director.name}` : ''}.`
        : `Cast details for ${item.title} will be updated soon on ${SITE_NAME}.`,
    },
    {
      question: `What is the IMDb rating of ${item.title}?`,
      answer: item.imdb_rating
        ? `${item.title} holds an IMDb rating of ${item.imdb_rating}/10${item.rotten_tomatoes ? ` and ${item.rotten_tomatoes} on Rotten Tomatoes` : ''}.`
        : `${item.title} has a community score of ${item.tmdb_rating || 'N/A'}/10 on ${SITE_NAME}.`,
    },
  ];
}

export function buildTitleSchemas(item) {
  const posterUrl = getTmdbImage(item.poster_path, 'w780');
  const schemas = [];

  const mainSchema = {
    '@context': 'https://schema.org',
    '@type': item.media_type === 'tv' ? 'TVSeries' : 'Movie',
    name: item.title,
    url: `${SITE_URL}/title/${item.slug}`,
    description: item.overview || `${item.title} details, cast, and trailer.`,
    datePublished: item.release_date || undefined,
    image: posterUrl || undefined,
    genre: (item.genres || []).map((g) => g.name),
    director: item.director?.name
      ? { '@type': 'Person', name: item.director.name }
      : undefined,
    actor: (item.cast_members || []).slice(0, 8).map((c) => ({
      '@type': 'Person',
      name: c.name,
    })),
  };

  const ratingValue = item.imdb_rating || (item.tmdb_rating > 0 ? item.tmdb_rating : null);
  if (ratingValue) {
    mainSchema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: String(ratingValue),
      bestRating: '10',
      worstRating: '1',
      ratingCount: item.tmdb_votes > 0 ? item.tmdb_votes : 100,
    };
  }
  schemas.push(mainSchema);

  if (item.trailer_key) {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      name: `${item.title} Official Trailer`,
      description: `Watch the official trailer of ${item.title} (${item.release_year || ''}).`,
      thumbnailUrl: `https://i.ytimg.com/vi/${item.trailer_key}/hqdefault.jpg`,
      uploadDate: item.release_date || new Date().toISOString().slice(0, 10),
      embedUrl: `https://www.youtube-nocookie.com/embed/${item.trailer_key}`,
    });
  }

  const faqs = buildTitleFaqs(item);
  schemas.push({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.answer,
      },
    })),
  });

  return schemas;
}

export function buildItemListSchema(items, listName) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: listName,
    itemListElement: (items || []).slice(0, 10).map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      url: `${SITE_URL}/title/${item.slug}`,
      name: item.title,
    })),
  };
}
