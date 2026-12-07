import { createClient } from '@supabase/supabase-js';

let cachedServerClient = null;

export function getSupabaseServer() {
  if (!cachedServerClient) {
    cachedServerClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        auth: { persistSession: false },
      }
    );
  }
  return cachedServerClient;
}
