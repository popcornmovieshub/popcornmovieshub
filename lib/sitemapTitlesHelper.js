import { getSupabaseServer } from './supabaseServer';

export const TITLES_PER_SITEMAP = 15000;

export async function getAllTitleEntries(siteUrl) {
  const now = new Date().toISOString();
  const seenSlugs = new Set();
  const titleEntries = [];

  try {
    const supabase = getSupabaseServer();
    const pageSize = 1000;
    let from = 0;

    while (true) {
      const { data, error } = await supabase
        .from('media_items')
        .select('id, slug, updated_at, created_at')
        .order('id', { ascending: true })
        .range(from, from + pageSize - 1);

      if (error || !data || data.length === 0) break;

      for (const row of data) {
        if (!row?.slug || seenSlugs.has(row.slug)) continue;
        seenSlugs.add(row.slug);

        titleEntries.push({
          url: `${siteUrl}/title/${row.slug}`,
          lastmod: new Date(row.updated_at || row.created_at || now).toISOString(),
        });
      }

      if (data.length < pageSize) break;
      from += pageSize;
    }
  } catch {
    // Keep partial/empty list if DB fails temporarily
  }

  return titleEntries;
}
