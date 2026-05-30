import sql from '@/app/api/utils/sql';

const GUEST_USER_ID = 'guest';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('user_id') || GUEST_USER_ID;

  try {
    const alerts = await sql`
      SELECT * FROM alerts WHERE user_id = ${userId} ORDER BY created_at DESC
    `;
    return Response.json({ alerts });
  } catch (error) {
    console.error('[GET /api/alerts]', error);
    return Response.json({ error: 'Failed to fetch alerts' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { symbol, alert_type, condition, user_id = GUEST_USER_ID } = body;

    if (!symbol || !alert_type || !condition) {
      return Response.json(
        { error: 'Missing required fields: symbol, alert_type, condition' },
        { status: 400 }
      );
    }

    const result = await sql`
      INSERT INTO alerts (user_id, symbol, alert_type, condition, is_active)
      VALUES (${user_id}, ${symbol}, ${alert_type}, ${JSON.stringify(condition)}::jsonb, true)
      RETURNING *
    `;

    return Response.json({ alert: result[0] }, { status: 201 });
  } catch (error) {
    console.error('[POST /api/alerts]', error);
    return Response.json({ error: 'Failed to create alert' }, { status: 500 });
  }
}
