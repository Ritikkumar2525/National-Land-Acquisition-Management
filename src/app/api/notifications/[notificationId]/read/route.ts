import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/db';
import { requireAuth } from '@/lib/server/auth';
import { handleApiError } from '@/lib/server/http';

export async function PATCH(
  _request: NextRequest,
  context: { params: Promise<{ notificationId: string }> }
) {
  try {
    const auth = await requireAuth();
    const { notificationId } = await context.params;

    const pool = getPool();
    const res = await pool.query<{ id: string; read: boolean }>(
      `UPDATE notifications
       SET read = TRUE
       WHERE (id::text = $1 OR slug_id = $1)
         AND (user_id = $2 OR (user_id IS NULL AND (target_role IS NULL OR target_role = $3 OR $3 = 'admin')))
       RETURNING id::text, read`,
      [notificationId, auth.user.id, auth.user.role]
    );

    const updated = res.rows[0];
    if (!updated) {
      return NextResponse.json({ error: 'Notification not found.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id: updated.id, read: updated.read });
  } catch (err) {
    return handleApiError(err);
  }
}
