import { cache } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSupabaseServer } from '../../../lib/supabaseServer';
import { getHubCatalog, getTodayIstIso } from '../../../lib/catalogQueries';

export const revalidate = 86400;

function extractPersonId(slug) {
  const match = String(slug || '').match(/-(\d+)$/);
  if (match) return Number(match[1]);
  if (/^\d+$/.test(String(slug || ''))) return Number(slug);
  return null;
}

function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
}

function toTitleSlug(title, year, id) {
  const clean = String(title || 'title')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return year ? `${clean}-${year}-${id}` : `${clean}-${id}`;
}

function resolveTmdbImg(path, size = 'w500') {
  if (!path) return null;
  if (String(path).startsWith('http')) return path;
  return `https://image.tmdb.org/t/p/${size}${path.startsWith('/') ? path : `/${path}`}`;
}

function parseJsonArray(raw) {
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

function calculateAge(birthday, deathday) {
  if (!birthday) return null;
  const birth = new Date(birthday);
  if (Number.isNaN(birth.getTime())) return null;
  const end = deathday ? new Date(deathday) : new Date();
  let age = end.getFullYear() - birth.getFullYear();
  const m = end.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && end.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

function formatBirthMonth(birthday) {
  if (!birthday) return null;
  const d = new Date(birthday);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString('en-US', { month: 'long' });
}

function formatFullDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function tmdbFetch(url, key) {
  const isBearer = String(key).length > 45;
  const finalUrl = isBearer
    ? url
    : `${url}${url.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(key)}`;
  const headers = isBearer ? { Authorization: `Bearer ${key}` } : {};
  return fetch(finalUrl, {
    headers,
    next: { revalidate: 86400 },
    signal: AbortSignal.timeout(4500),
  });
}

async function fetchWikipediaExtract(name) {
  if (!name) return null;
  try {
    const encoded = encodeURIComponent(String(name).trim().replace(/\s+/g, '_'));
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encoded}`,
      {
        headers: {
          'User-Agent': 'PopcornMoviesHub/1.0 (https://popcornmovieshub.vercel.app)',
          Accept: 'application/json',
        },
        next: { revalidate: 86400 },
        signal: AbortSignal.timeout(3000),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.type === 'disambiguation' || !data?.extract) return null;
    return String(data.extract).trim();
  } catch {
    return null;
  }
}

const getPersonBundle = cache(async (personId) => {
  if (!personId) return null;

  const apiKey =
    process.env.TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY ||
    process.env.TMDB_ACCESS_TOKEN ||
    process.env.TMDB_READ_ACCESS_TOKEN;

  let tmdbPerson = null;
  if (apiKey) {
    try {
      const res = await tmdbFetch(
        `https://api.themoviedb.org/3/person/${personId}?append_to_response=combined_credits,external_ids`,
        apiKey
      );
      if (res.ok) {
        tmdbPerson = await res.json();
      }
    } catch {}
  }

  const catalog = await getHubCatalog();
  const supabase = getSupabaseServer();
  const { data: dbRows } = await supabase
    .from('media_items')
    .select(
      'id, tmdb_id, slug, title, media_type, poster_path, release_date, release_year, imdb_rating, tmdb_rating, popularity, original_language, cast_data, cast_members, crew_data'
    )
    .order('popularity', { ascending: false, nullsFirst: false })
    .limit(500);

  let fallbackName = tmdbPerson?.name || null;
  let fallbackProfile = tmdbPerson?.profile_path || null;
  let fallbackDept = tmdbPerson?.known_for_department || 'Acting';
  const localCredits = [];
  const relatedStarsMap = new Map();

  for (const row of dbRows || []) {
    const castArr = parseJsonArray(row.cast_data).length
      ? parseJsonArray(row.cast_data)
      : parseJsonArray(row.cast_members);
    const crewArr = parseJsonArray(row.crew_data);

    const matchedCast = castArr.find(
      (c) => Number(c?.id || c?.person_id || c?.tmdb_id) === Number(personId)
    );
    const matchedCrew = crewArr.find(
      (c) => Number(c?.id || c?.person_id || c?.tmdb_id) === Number(personId)
    );
