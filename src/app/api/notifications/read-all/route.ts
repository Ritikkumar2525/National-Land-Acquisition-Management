import { NextResponse } from 'next/server';
import { getPool } from '@/db';
import { requireAuth } from '@/lib/server/auth';
import { handleApiError } from '@/lib/server/http';

export async function POST() {
  try {
    const auth = await requireAuth();
    const pool = getPool();
    const res = await pool.query(
      `UPDATE notifications
       SET read = TRUE
       WHERE read = FALSE
         AND (user_id = $1 OR (user_id IS NULL AND (target_role IS NULL OR target_role = $2 OR $2 = 'admin')))`,
      [auth.user.id, auth.user.role]
    );

    return NextResponse.json({ ok: true, updatedCount: res.rowCount ?? 0 });
  } catch (err) {
    return handleApiError(err);
  }
}
