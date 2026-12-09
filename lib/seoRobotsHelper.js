import { createClient } from '@supabase/supabase-js';

export async function getCelebRobotsDirective(slug) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!url || !key) return { index: true, follow: true };

    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data } = await supabase
      .from('celeb_profiles')
      .select('publish_status')
      .eq('slug', slug)
      .maybeSingle();

    if (data && data.publish_status === 'queued') {
      return { index: false, follow: true };
    }
  } catch {
    // Fallback to indexable for existing core celebs
  }
  return { index: true, follow: true };
}
