import Link from 'next/link';
import { getSupabaseServer } from '../lib/supabaseServer';
import {
  classifyContentType,
  getHubCatalog,
  getReleasedTrending,
  getTodayIstIso,
  normalizeMediaCard,
} from '../lib/catalogQueries';
import BornTodaySection from '../components/BornTodaySection';
import HeroSlider from '../components/HeroSlider';

export const revalidate = 3600;

function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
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

function resolvePoster(item) {
  const raw = item?.poster_url || item?.poster_path;
  if (!raw) return null;
  if (raw.startsWith('http')) return raw;
  return `https://image.tmdb.org/t/p/w500${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function resolveProfileImg(path) {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return `https://image.tmdb.org/t/p/w300${path.startsWith('/') ? '' : '/'}${path}`;
}

function formatShortDate(isoDate) {
  if (!isoDate) return 'Coming Soon';
  const d = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

function getTypeLabel(mediaType) {
  if (mediaType === 'tv_show') return 'TV Show';
  if (mediaType === 'series' || mediaType === 'tv') return 'Web Series';
  return 'Movie';
}

function findTmdbKeyFromEnv() {
  const direct =
    process.env.TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY ||
    process.env.TMDB_ACCESS_TOKEN ||
    process.env.TMDB_READ_ACCESS_TOKEN ||
    process.env.TMDB_TOKEN ||
    process.env.NEXT_PUBLIC_TMDB_TOKEN;
  if (direct) return direct;

  for (const [k, v] of Object.entries(process.env)) {
    const upper = k.toUpperCase();
    if (
      upper.includes('TMDB') &&
      !upper.includes('URL') &&
      !upper.includes('IMAGE') &&
      typeof v === 'string' &&
      v.trim().length > 10
    ) {
      return v.trim();
    }
  }
  return '';
}

async function fetchTmdbPopularPeopleFallback(limit = 6) {
  const key = findTmdbKeyFromEnv();
  if (!key) return [];

  try {
    const isBearer = String(key).length > 45;
    const url = isBearer
      ? 'https://api.themoviedb.org/3/person/popular?language=en-US&page=1'
      : `https://api.themoviedb.org/3/person/popular?language=en-US&page=1&api_key=${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      headers: isBearer ? { Authorization: `Bearer ${key}` } : {},
      next: { revalidate: 86400 },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.results || [])
      .filter((p) => p?.id && p?.name && p?.profile_path)
      .slice(0, limit)
      .map((p) => ({
        id: Number(p.id),
        name: p.name,
        profilePath: p.profile_path,
        roleLabel: p.known_for_department || 'Actor',
        knownFor: p.known_for?.[0]?.title || p.known_for?.[0]?.name || '',
      }));
  } catch {
    return [];
  }
}

async function getHomepageExtras() {
  const supabase = getSupabaseServer();
  const todayIst = getTodayIstIso();

  const [{ data: mediaRows }, { data: celebRows }] = await Promise.all([
    supabase.from('media_items').select('*').limit(300),
    supabase.from('celebrities').select('*').limit(40),
  ]);

  const rows = Array.isArray(mediaRows) ? mediaRows : [];

  // 1. TV & Reality Shows (Broadcast Daily Soaps + Reality & Talk Shows)
  const tvShows = rows
    .filter((row) => row?.slug && (row?.title || row?.name) && classifyContentType(row) === 'tv_show')
    .map((row) => normalizeMediaCard(row, todayIst))
    .sort((a, b) => b.popularity - a.popularity)
