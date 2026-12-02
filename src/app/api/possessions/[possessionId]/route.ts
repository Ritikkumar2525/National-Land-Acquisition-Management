import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';
import { promoteParcelStatus } from '@/lib/server/parcel-sync';

const updatePossessionSchema = z.object({
  status: z.enum(['pending', 'recorded', 'taken', 'disputed']),
  authority: z.string().trim().min(2).max(200).optional(),
  possessionDate: z.string().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ possessionId: string }> }
) {
  try {
    const auth = await requireAuth([
      'central_ministry',
      'state_government',
      'district_authority',
      'admin',
    ]);
    const { possessionId } = await context.params;
    const body = await request.json();
    const input = updatePossessionSchema.parse(body);
    const meta = getRequestMeta(request);

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const existingRes = await client.query<{
        id: string;
        code: string;
        parcel_id: string;
        status: string;
        authority: string;
      }>(
        `SELECT id, code, parcel_id, status, authority
         FROM possessions
         WHERE id::text = $1 OR slug_id = $1 OR code = $1 OR certificate_number = $1
         LIMIT 1
         FOR UPDATE`,
        [possessionId]
      );
      const poss = existingRes.rows[0];
      if (!poss) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Possession record not found.' }, { status: 404 });
      }

      const dateIso = input.possessionDate ? new Date(input.possessionDate).toISOString() : null;
      await client.query(
        `UPDATE possessions
         SET status = $1,
             authority = COALESCE($2, authority),
             possession_date = COALESCE($3::timestamptz, possession_date)
         WHERE id = $4`,
        [input.status, input.authority ?? null, dateIso, poss.id]
      );

      if (input.status === 'taken') {
        await promoteParcelStatus(client, poss.parcel_id, 'possession');
      }

      await writeAuditLog(
        {
          action: 'UPDATE_POSSESSION_STATUS',
          module: 'possession',
          severity: input.status === 'disputed' ? 'warning' : 'info',
          entity: 'Possession',
          entityId: poss.code,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Updated possession ${poss.code} status ${poss.status} -> ${input.status}`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json({ ok: true, id: poss.id, code: poss.code, status: input.status });
    } catch (innerErr) {
      await client.query('ROLLBACK');
      throw innerErr;
    } finally {
      client.release();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
