import {
  getAdminSupabase,
  fetchMixedLiveTrends,
  analyzeAndQueueTopics,
  runHourlyDripCycle,
} from '../../../../lib/agentEngine';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const authHeader = request.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = getAdminSupabase();
  const { count } = await supabase
    .from('web_stories')
    .select('id', { count: 'exact', head: true })
    .eq('publish_status', 'queued');

  let autoDiscovery = null;
  if ((count || 0) < 5) {
    const liveTrends = await fetchMixedLiveTrends();
    autoDiscovery = await analyzeAndQueueTopics(liveTrends);
  }

  const dripResult = await runHourlyDripCycle({ force: false });
  return Response.json({ ok: true, autoDiscovery, dripResult });
}
