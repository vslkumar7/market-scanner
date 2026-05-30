import sql from '@/app/api/utils/sql';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const body = await request.json();
    const { is_active } = body;

    const result = await sql`
      UPDATE alerts SET is_active = ${is_active} WHERE id = ${id} RETURNING *
    `;

    if (result.length === 0) {
      return Response.json({ error: 'Alert not found' }, { status: 404 });
    }

    return Response.json({ alert: result[0] });
  } catch (error) {
    console.error('[PATCH /api/alerts/:id]', error);
    return Response.json({ error: 'Failed to update alert' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await sql`DELETE FROM alerts WHERE id = ${id}`;
    return Response.json({ success: true });
  } catch (error) {
    console.error('[DELETE /api/alerts/:id]', error);
    return Response.json({ error: 'Failed to delete alert' }, { status: 500 });
  }
}
