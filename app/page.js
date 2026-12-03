import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: {
    fetch: (url, options = {}) => {
      return fetch(url, { ...options, cache: 'no-store' });
    },
  },
});

export function getTmdbImage(path, size = 'w500') {
  if (!path) return null;
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

export async function getHomeData() {
  const [trendingRes, recentRes, indianRes, theatresRes, upcomingRes] = await Promise.all([
    supabase
      .from('media_items')
      .select('*')
      .eq('is_trending', true)
      .order('popularity', { ascending: false })
      .limit(12),
    supabase
      .from('media_items')
      .select('*')
      .order('id', { ascending: false })
      .limit(12),
    supabase
      .from('media_items')
      .select('*')
      .in('original_language', ['hi', 'ta', 'te', 'ml', 'kn', 'pa'])
      .order('popularity', { ascending: false })
      .limit(12),
    supabase
      .from('media_items')
      .select('*')
      .eq('is_in_theatres', true)
      .order('popularity', { ascending: false })
      .limit(12),
    supabase
      .from('media_items')
      .select('*')
      .eq('is_upcoming', true)
      .order('release_date', { ascending: true })
      .limit(12),
  ]);

  return {
    trending: trendingRes.data || [],
    recent: recentRes.data || [],
    indian: indianRes.data || [],
    inTheatres: theatresRes.data || [],
    upcoming: upcomingRes.data || [],
  };
}

export async function getMediaBySlug(slug) {
  const { data } = await supabase
    .from('media_items')
    .select('*')
    .eq('slug', slug)
    .single();
  return data || null;
}

export async function getSimilarMedia(item) {
  const { data } = await supabase
    .from('media_items')
    .select('*')
    .eq('media_type', item.media_type)
    .neq('id', item.id)
    .order('popularity', { ascending: false })
    .limit(6);
  return data || [];
}
