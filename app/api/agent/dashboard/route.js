import {
  getAdminSupabase,
  analyzeAndQueueTopics,
  fetchMixedLiveTrends,
  parseTrendsCsvOrText,
  runHourlyDripCycle,
  writeAgentLog,
} from '../../../../lib/agentEngine';

export const dynamic = 'force-dynamic';

function isAuthorized(request) {
  const adminSecret = process.env.ADMIN_SECRET || 'akash-pmh-2026';
  const provided = request.headers.get('x-admin-key');
  return provided === adminSecret;
}

export async function GET(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: 'Invalid Admin Key' }, { status: 401 });
  }

  const supabase = getAdminSupabase();
  const now = new Date();
  const istTime = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const istDateStr = istTime.toISOString().slice(0, 10);
  const startOfIstDayUtc = new Date(`${istDateStr}T00:00:00+05:30`).toISOString();

  const [
    queuedStoriesRes,
    publishedStoriesRes,
    queuedCelebsRes,
    publishedCelebsRes,
    queuedTitlesRes,
    todayStoriesRes,
    todayCelebsRes,
    logsRes,
  ] = await Promise.all([
    supabase.from('web_stories').select('*').eq('publish_status', 'queued').order('created_at', { ascending: true }).limit(50),
    supabase.from('web_stories').select('*').eq('publish_status', 'published').order('published_at', { ascending: false }).limit(50),
    supabase.from('celeb_profiles').select('*').eq('publish_status', 'queued').order('created_at', { ascending: true }).limit(100),
    supabase.from('celeb_profiles').select('*').eq('publish_status', 'published').order('published_at', { ascending: false }).limit(50),
    supabase.from('media_items').select('id, slug, title, industry, trend_reason, publish_status, in_sitemap, created_at').eq('publish_status', 'queued').order('created_at', { ascending: true }).limit(50),
    supabase.from('web_stories').select('id', { count: 'exact', head: true }).eq('publish_status', 'published').gte('published_at', startOfIstDayUtc),
    supabase.from('celeb_profiles').select('id', { count: 'exact', head: true }).eq('publish_status', 'published').gte('published_at', startOfIstDayUtc),
    supabase.from('agent_logs').select('*').order('created_at', { ascending: false }).limit(80),
  ]);

  return Response.json({
    ok: true,
    todayQuota: {
      storiesPublished: todayStoriesRes.count || 0,
      storiesLimit: 10,
      celebsPublished: todayCelebsRes.count || 0,
      celebsLimit: 12,
    },
    queuedStories: queuedStoriesRes.data || [],
    publishedStories: publishedStoriesRes.data || [],
    queuedCelebs: queuedCelebsRes.data || [],
    publishedCelebs: publishedCelebsRes.data || [],
    queuedTitles: queuedTitlesRes.data || [],
    logs: logsRes.data || [],
  });
}

export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: 'Invalid Admin Key' }, { status: 401 });
  }

  const body = await request.json();
  const action = body?.action;
  const supabase = getAdminSupabase();

  if (action === 'upload_csv_or_text') {
    const keywords = parseTrendsCsvOrText(body?.rawText || '');
    if (keywords.length === 0) {
      return Response.json({ error: 'No valid trend keywords found in input' }, { status: 400 });
    }
    const result = await analyzeAndQueueTopics(keywords);
    return Response.json({ ok: true, result });
  }

  if (action === 'sync_live_trends') {
    const mixedTrends = await fetchMixedLiveTrends();
    const result = await analyzeAndQueueTopics(mixedTrends);
    return Response.json({ ok: true, result });
  }

  if (action === 'run_drip_now') {
    const result = await runHourlyDripCycle({ force: true });
    return Response.json({ ok: true, result });
  }

  if (action === 'force_publish_celeb') {
    const id = body?.id;
    const nowIso = new Date().toISOString();
    const { data: celeb } = await supabase
      .from('celeb_profiles')
      .update({
        publish_status: 'published',
        robots_directive: 'index, follow',
        in_sitemap: true,
        published_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', id)
      .select()
      .single();

    if (celeb) {
      await writeAgentLog(supabase, {
        action_type: 'MANUAL_PUBLISH_CELEB',
        entity_type: 'person',
        entity_title: celeb.name,
        target_url: `/person/${celeb.slug}`,
        status: 'published',
        details: 'Manually fast-tracked from Dashboard: removed noindex -> index, follow & added to sitemap.',
      });
    }
    return Response.json({ ok: true });
  }

  return Response.json({ error: 'Unknown action' }, { status: 400 });
}
