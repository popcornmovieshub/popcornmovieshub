export function resolveImage(raw, size = 'w500') {
  if (!raw) return null;
  if (raw.startsWith('http')) {
    return raw.replace(/\/t\/p\/(original|w1280|w780|w500|w342|w185)\//, `/t/p/${size}/`);
  }
  return `https://image.tmdb.org/t/p/${size}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

export function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
}

export function toGenreSlug(name) {
  const lower = String(name || '').toLowerCase().trim();
  if (lower === 'science fiction' || lower === 'sci-fi & fantasy') return 'sci-fi';
  if (lower === 'crime & mystery' || lower === 'mystery') return 'crime';
  return lower.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export function parseArray(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function formatUsd(amount) {
  const num = Number(amount || 0);
  if (!num || num <= 0) return null;
  if (num >= 1_000_000_000) return `$${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `$${(num / 1_000_000).toFixed(1)}M`;
  return `$${num.toLocaleString('en-US')}`;
}

export function parseGenres(raw) {
  if (Array.isArray(raw)) {
    return raw.map((g) => (typeof g === 'string' ? g : g?.name)).filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

export function extractTmdbIdFromSlug(slug, releaseYear) {
  const match = String(slug || '').match(/-(\d+)$/);
  if (!match) return null;
  const num = Number(match[1]);
  if (releaseYear && num === Number(releaseYear)) return null;
  if (num >= 1950 && num <= 2035) return null;
  return num;
}

export function getOttWatchUrl(providerName, title, fallbackLink) {
  const p = String(providerName || '').toLowerCase();
  const q = encodeURIComponent(title || '');
  if (p.includes('netflix')) return `https://www.netflix.com/search?q=${q}`;
  if (p.includes('amazon') || p.includes('prime')) {
    return `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${q}`;
  }
  if (p.includes('hotstar')) return `https://www.hotstar.com/in/explore?search_query=${q}`;
  if (p.includes('sony')) return `https://www.sonyliv.com/search/${q}`;
  if (p.includes('zee')) return `https://www.zee5.com/search?q=${q}`;
  if (p.includes('apple')) return `https://tv.apple.com/in/search?term=${q}`;
  if (p.includes('jio')) return `https://www.jiocinema.com/search/${q}`;
  if (fallbackLink) return fallbackLink;
  return `https://www.google.com/search?q=${encodeURIComponent(`${title} watch online ${providerName}`)}`;
}

export function getCertificationInfo(liveTmdb, isEpisodic, genres) {
  let cert = '';
  if (isEpisodic) {
    const list = liveTmdb?.content_ratings?.results || [];
    cert =
      list.find((r) => r.iso_3166_1 === 'IN')?.rating ||
      list.find((r) => r.iso_3166_1 === 'US')?.rating ||
      '';
  } else {
    const list = liveTmdb?.release_dates?.results || [];
    const inBlock = list.find((r) => r.iso_3166_1 === 'IN')?.release_dates || [];
    const usBlock = list.find((r) => r.iso_3166_1 === 'US')?.release_dates || [];
    cert =
      inBlock.find((d) => d.certification)?.certification ||
      usBlock.find((d) => d.certification)?.certification ||
      '';
  }

  const upper = cert.toUpperCase();
  const gLower = genres.join(' ').toLowerCase();

  if (['A', 'R', 'NC-17', 'TV-MA', '18'].includes(upper)) {
    return {
      badge: cert || '18+ / A',
      label: 'Adults Only (Mature Themes)',
      tone: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
    };
  }
  if (
    ['U', 'G', 'PG', 'TV-G', 'TV-PG', 'TV-Y', 'TV-Y7'].includes(upper) ||
    gLower.includes('family') ||
    gLower.includes('animation')
  ) {
    return {
      badge: cert || 'U / Family',
      label: 'Family-Friendly Viewing',
      tone: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
    };
  }
  return {
    badge: cert || 'U/A 13+',
    label: 'Parental Guidance Recommended for Kids',
    tone: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  };
}

export async function fetchLiveTmdbEnrichment(item, slug, isEpisodic) {
  const apiKey = process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY;
  if (!apiKey) return null;

  const type = isEpisodic ? 'tv' : 'movie';
  let resolvedId = item.tmdb_id || extractTmdbIdFromSlug(slug, item.release_year);

  try {
    let details = null;

    if (resolvedId) {
      const res = await fetch(
        `https://api.themoviedb.org/3/${type}/${resolvedId}?api_key=${apiKey}&append_to_response=credits,videos,images,watch/providers,release_dates,content_ratings&include_image_language=en,hi,ta,te,ml,kn,null`,
        { signal: AbortSignal.timeout(4500), next: { revalidate: 86400 } }
      );
      if (res.ok) details = await res.json();
      else resolvedId = null;
    }

    if (!details && item.title) {
      const yearParam = item.release_year
        ? type === 'tv'
          ? `&first_air_date_year=${item.release_year}`
          : `&year=${item.release_year}`
        : '';
      const searchRes = await fetch(
        `https://api.themoviedb.org/3/search/${type}?api_key=${apiKey}&query=${encodeURIComponent(item.title)}${yearParam}`,
        { signal: AbortSignal.timeout(4500), next: { revalidate: 86400 } }
      );
      if (searchRes.ok) {
        const searchJson = await searchRes.json();
        const foundId = searchJson.results?.[0]?.id || null;
        if (foundId) {
          resolvedId = foundId;
          const detailRes = await fetch(
            `https://api.themoviedb.org/3/${type}/${resolvedId}?api_key=${apiKey}&append_to_response=credits,videos,images,watch/providers,release_dates,content_ratings&include_image_language=en,hi,ta,te,ml,kn,null`,
            { signal: AbortSignal.timeout(4500), next: { revalidate: 86400 } }
          );
          if (detailRes.ok) details = await detailRes.json();
        }
      }
    }

    if (!details) return null;

    let firstSeasonNumber = null;
    let firstSeasonEpisodes = [];
    if (type === 'tv') {
      const validSeasons = (details.seasons || []).filter((s) => s.season_number > 0);
      firstSeasonNumber = validSeasons[0]?.season_number || 1;
      const epRes = await fetch(
        `https://api.themoviedb.org/3/tv/${resolvedId}/season/${firstSeasonNumber}?api_key=${apiKey}`,
        { signal: AbortSignal.timeout(4500), next: { revalidate: 86400 } }
      );
      if (epRes.ok) {
        const epJson = await epRes.json();
        firstSeasonEpisodes = (epJson.episodes || []).map((ep) => ({
          id: ep.id,
          episode_number: ep.episode_number,
          name: ep.name || `Episode ${ep.episode_number}`,
          overview: ep.overview || '',
          air_date: ep.air_date || '',
          runtime: ep.runtime || null,
          still_path: ep.still_path || null,
          vote_average: ep.vote_average || 0,
        }));
      }
    }

    let collectionParts = [];
    if (type === 'movie' && details.belongs_to_collection?.id) {
      const colRes = await fetch(
        `https://api.themoviedb.org/3/collection/${details.belongs_to_collection.id}?api_key=${apiKey}`,
        { signal: AbortSignal.timeout(4500), next: { revalidate: 86400 } }
      );
      if (colRes.ok) {
        const colJson = await colRes.json();
        collectionParts = (colJson.parts || []).sort((a, b) =>
          String(a.release_date || '9999').localeCompare(String(b.release_date || '9999'))
        );
      }
    }

    return {
      ...details,
      _resolvedTmdbId: resolvedId,
      _firstSeasonNumber: firstSeasonNumber,
      _firstSeasonEpisodes: firstSeasonEpisodes,
      _collectionParts: collectionParts,
    };
  } catch {
    return null;
  }
}

export function buildTitleFaqs({
  item,
  rating,
  ottNames,
  certInfo,
  leadNames,
  isEpisodic,
  seasonsCount,
  episodesCount,
  directorNames,
  typeBadge,
  genres,
  revenueUsd,
  budgetUsd,
  hasAwards,
  mainTrailerKey,
}) {
  return [
    {
      q: `What is the IMDb / audience rating of ${item.title}?`,
      a: rating
        ? `${item.title} holds a verified rating of ${rating.toFixed(1)}/10 on PopcornMoviesHub.`
        : `Audience ratings for ${item.title} will be updated as soon as it releases and viewer votes come in.`,
    },
    {
      q: `When was ${item.title} released?`,
      a: item.release_date
        ? `${item.title} is dated ${item.release_date}${item.release_year ? ` (${item.release_year})` : ''}.`
        : `${item.title} is scheduled for release in ${item.release_year || 'an upcoming window'}.`,
    },
    {
      q: `Where can I watch ${item.title} online on OTT in India?`,
      a: ottNames
        ? `${item.title} is available to stream or rent in India on ${ottNames}. Direct streaming links are provided in the top bar and Where to Watch section.`
        : `Digital OTT streaming rights for ${item.title} are updated as soon as Netflix, Prime Video, JioHotstar, or other platforms announce streaming dates.`,
    },
    {
      q: `Is ${item.title} suitable for family viewing?`,
      a: `${item.title} carries a ${certInfo.badge} certification (${certInfo.label}).`,
    },
    {
      q: `Who are the lead actors in ${item.title}?`,
      a: leadNames
        ? `The main cast of ${item.title} features ${leadNames}. Click any actor on this page to view their full biography and filmography.`
        : `Full cast credits for ${item.title} are listed in the Cast & Crew section above.`,
    },
    {
      q: isEpisodic
        ? `How many seasons and episodes does ${item.title} have?`
        : `Who directed ${item.title}?`,
      a: isEpisodic
        ? `${item.title} consists of ${seasonsCount || 'multiple'} season(s)${episodesCount ? ` with a total of ${episodesCount} episodes` : ''}. Expand each season above to browse episodes.`
        : directorNames
        ? `${item.title} is directed by ${directorNames}.`
        : `Direction and production credits for ${item.title} are available in the crew section.`,
    },
    {
      q: isEpisodic
        ? `Is ${item.title} a movie or a ${typeBadge.toLowerCase()}?`
        : `What was the worldwide box office collection of ${item.title}?`,
      a: isEpisodic
        ? `${item.title} is a ${typeBadge.toLowerCase()}${genres.length ? ` spanning ${genres.join(', ')}` : ''}.`
        : revenueUsd
        ? `${item.title} grossed ${revenueUsd} USD worldwide at the box office${budgetUsd ? ` against a production budget of ${budgetUsd} USD` : ''}.`
        : `Official worldwide box office figures for ${item.title} are updated once studio theatrical reports are published.`,
    },
    {
      q: `What genre is ${item.title}?`,
      a: genres.length
        ? `${item.title} belongs to the ${genres.join(', ')} genre${genres.length > 1 ? 's' : ''}.`
        : `${item.title} is listed in our entertainment catalog with full plot and cast details.`,
    },
    {
      q: `Has ${item.title} won any major awards or nominations?`,
      a: hasAwards
        ? `Yes — ${item.title} has achieved ${item.awards}.`
        : `Award nominations and festival honors for ${item.title} are tracked automatically.`,
    },
    {
      q: `Can I watch the official trailer and latest clips of ${item.title} here?`,
      a: mainTrailerKey
        ? `Yes, the official YouTube trailer, songs, and latest video clips for ${item.title} are embedded directly on this page.`
        : `Official trailers and teasers for ${item.title} are added automatically as soon as the studio releases them.`,
    },
  ];
}
