import sql from '@/app/api/utils/sql';

const GUEST_USER_ID = 'guest';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('user_id') || GUEST_USER_ID;

  try {
    const history = await sql`
      SELECT
        ah.id,
        ah.alert_id,
        ah.symbol,
        ah.message,
        ah.price_at_trigger,
        ah.triggered_at,
        a.alert_type,
        a.condition
      FROM alert_history ah
      JOIN alerts a ON a.id = ah.alert_id
      WHERE a.user_id = ${userId}
      ORDER BY ah.triggered_at DESC
      LIMIT 100
    `;
    return Response.json({ history });
  } catch (error) {
    console.error('[GET /api/alerts/history]', error);
    return Response.json({ error: 'Failed to fetch alert history' }, { status: 500 });
  }
}
