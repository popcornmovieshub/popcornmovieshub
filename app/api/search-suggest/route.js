import { NextResponse } from 'next/server';
import { getSupabaseServer } from '../../../lib/supabaseServer';

function getTmdbKey() {
  return (
    process.env.TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY ||
    process.env.TMDB_ACCESS_TOKEN ||
    process.env.TMDB_READ_ACCESS_TOKEN ||
    ''
  );
}

function tmdbFetch(url, key) {
  const isBearer = String(key).length > 45;
  const finalUrl = isBearer
    ? url
    : `${url}${url.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(key)}`;
  const headers = isBearer ? { Authorization: `Bearer ${key}` } : {};
  return fetch(finalUrl, { headers, next: { revalidate: 3600 } });
}

function resolvePoster(raw) {
  if (!raw) return null;
  if (raw.startsWith('http')) return raw;
  return `https://image.tmdb.org/t/p/w200${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function getLocalTypeLabel(item) {
  const t = String(item?.media_type || '').toLowerCase().trim();
  const hasSeasons =
    Number(item?.seasons_count || 0) > 0 ||
    (Array.isArray(item?.seasons_data) && item.seasons_data.length > 0);
  if (hasSeasons || ['tv', 'series', 'web_series', 'web series', 'tv_series', 'tv_show', 'show'].includes(t)) {
    return 'series';
  }
  return 'movie';
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const rawQuery = String(searchParams.get('q') || '').trim();

  if (rawQuery.length < 2) {
    return NextResponse.json({ titles: [], people: [] });
  }

  const safePattern = rawQuery.replace(/[%_]/g, '');
  const lowerQuery = rawQuery.toLowerCase();
  const supabase = getSupabaseServer();
  const apiKey = getTmdbKey();

  const [localRes, tmdbMultiRes, tmdbPeopleRes] = await Promise.all([
    supabase
      .from('media_items')
      .select('*')
      .ilike('title', `%${safePattern}%`)
      .order('popularity', { ascending: false, nullsFirst: false })
      .limit(15),
    apiKey
      ? tmdbFetch(
          `https://api.themoviedb.org/3/search/multi?query=${encodeURIComponent(rawQuery)}&page=1`,
          apiKey
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null),
    apiKey
      ? tmdbFetch(
          `https://api.themoviedb.org/3/search/person?query=${encodeURIComponent(rawQuery)}&page=1`,
          apiKey
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null),
  ]);

  const localRows = Array.isArray(localRes?.data) ? localRes.data : [];

  // Sort local matches so titles starting with typed letters appear first
  const sortedLocal = [...localRows].sort((a, b) => {
    const aStarts = String(a.title || '').toLowerCase().startsWith(lowerQuery) ? 1 : 0;
    const bStarts = String(b.title || '').toLowerCase().startsWith(lowerQuery) ? 1 : 0;
    if (aStarts !== bStarts) return bStarts - aStarts;
    return Number(b.popularity || 0) - Number(a.popularity || 0);
  });

  const titlesList = [];
  const seenTmdbIds = new Set();
  const seenTitleKeys = new Set();

  // 1. Add local Supabase titles first (direct /title/[slug] links)
  for (const item of sortedLocal) {
    if (!item?.title || !item?.slug) continue;
    const year =
      item.release_year ||
      (item.release_date ? String(item.release_date).slice(0, 4) : '');
    const tKey = `${String(item.title).toLowerCase().trim()}-${year}`;
    if (seenTitleKeys.has(tKey)) continue;
    seenTitleKeys.add(tKey);
    if (item.tmdb_id) seenTmdbIds.add(Number(item.tmdb_id));

    titlesList.push({
      id: `local-${item.id}`,
      title: item.title,
      href: `/title/${item.slug}`,
      poster: resolvePoster(item.poster_url || item.poster_path),
      year: year ? String(year) : '',
      type: getLocalTypeLabel(item),
      rating: Number(item.imdb_rating || item.tmdb_rating || item.vote_average || item.rating || 0),
    });
  }

  // 2. Top up with live TMDB titles so every search feels instant and rich
  for (const m of tmdbMultiRes?.results || []) {
    if (titlesList.length >= 12) break;
    if (m.media_type !== 'movie' && m.media_type !== 'tv') continue;
    const title = m.title || m.name;
    if (!title) continue;
    const release = m.release_date || m.first_air_date || '';
    const year = release ? String(release).slice(0, 4) : '';
    const tKey = `${title.toLowerCase().trim()}-${year}`;
    if (seenTmdbIds.has(Number(m.id)) || seenTitleKeys.has(tKey)) continue;

    seenTmdbIds.add(Number(m.id));
    seenTitleKeys.add(tKey);

    titlesList.push({
      id: `tmdb-${m.media_type}-${m.id}`,
      title,
      href: `/search?q=${encodeURIComponent(title)}`,
      poster: m.poster_path ? `https://image.tmdb.org/t/p/w200${m.poster_path}` : null,
      year,
      type: m.media_type === 'tv' ? 'series' : 'movie',
      rating: Number(m.vote_average || 0),
    });
  }

  // 3. Collect matching Celebrities & Directors (direct /person/[slug] links)
  const peopleMap = new Map();
  const rawPeople = [
    ...(tmdbPeopleRes?.results || []),
    ...(tmdbMultiRes?.results || []).filter((r) => r.media_type === 'person'),
  ];

  for (const p of rawPeople) {
    const pid = Number(p?.id);
    if (!pid || !p?.name || peopleMap.has(pid)) continue;
    const knownFor = (p.known_for || [])
      .map((k) => k.title || k.name)
      .filter(Boolean)
      .slice(0, 2)
      .join(', ');

    peopleMap.set(pid, {
      id: pid,
      name: p.name,
      profilePath: p.profile_path ? `https://image.tmdb.org/t/p/w200${p.profile_path}` : null,
      department: p.known_for_department || 'Acting',
      knownFor,
    });

    if (peopleMap.size >= 12) break;
  }

  return NextResponse.json(
    {
      titles: titlesList.slice(0, 12),
      people: Array.from(peopleMap.values()),
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    }
  );
}
