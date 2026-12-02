import { supabase } from '../lib/supabase';
import { SITE_URL } from '../lib/seo';

export const dynamic = 'force-dynamic';

export default async function sitemap() {
  const { data: items } = await supabase
    .from('media_items')
    .select('slug, updated_at')
    .order('updated_at', { ascending: false })
    .limit(5000);

  const staticRoutes = [
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/browse`,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 0.8,
    },
  ];

  const titleRoutes = (items || []).map((item) => ({
    url: `${SITE_URL}/title/${item.slug}`,
    lastModified: item.updated_at ? new Date(item.updated_at) : new Date(),
    changeFrequency: 'daily',
    priority: 0.9,
  }));

  return [...staticRoutes, ...titleRoutes];
}
