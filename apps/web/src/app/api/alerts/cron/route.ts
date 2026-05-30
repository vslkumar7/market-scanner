/**
 * GET /api/alerts/cron?secret=YOUR_CRON_SECRET
 *
 * External cron-safe endpoint. Call this every minute from:
 *  - cron-job.org (free, 1-min interval)
 *  - UptimeRobot monitor (HTTP GET)
 *  - GitHub Actions scheduled workflow
 *
 * Secured with CRON_SECRET env var. If not set, any request is allowed
 * (useful for dev). In production, always set CRON_SECRET.
 */
import { runAlertCheck } from '@/app/api/alerts/check/route';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const secret = searchParams.get('secret');
    const cronSecret = process.env.CRON_SECRET;

    // If CRON_SECRET is set, validate it
    if (cronSecret && secret !== cronSecret) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const start = Date.now();

    // Check ALL active alerts across all users
    const result = await runAlertCheck(undefined);

    const elapsed = Date.now() - start;

    console.log(
      `[alerts/cron] Checked ${result.checked} alerts in ${elapsed}ms — ${result.triggered} triggered`
    );

    return Response.json({
      ok: true,
      checked: result.checked,
      triggered: result.triggered,
      elapsedMs: elapsed,
      triggeredAlerts: result.triggeredAlerts.map((a) => ({
        symbol: a.symbol,
        message: a.message,
      })),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[GET /api/alerts/cron]', error);
    return Response.json({ error: 'Cron check failed' }, { status: 500 });
  }
}
