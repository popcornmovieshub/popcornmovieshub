import { runHourlyDripCycle } from '../../../../lib/agentEngine';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const authHeader = request.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const result = await runHourlyDripCycle({ force: false });
  return Response.json(result);
}
