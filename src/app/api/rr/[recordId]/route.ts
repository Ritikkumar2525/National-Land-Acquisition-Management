import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';

const updateRRSchema = z.object({
  status: z
    .enum(['in-progress', 'resettled', 'rehabilitated', 'completed', 'plan-prepared'])
    .optional(),
  action: z.enum(['start', 'complete']).optional(),
  description: z.string().trim().min(5).max(1500).optional(),
  benefits: z.array(z.string().trim().min(1).max(200)).min(1).optional(),
});

const TERMINAL_STATUSES = new Set(['resettled', 'rehabilitated', 'completed']);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ recordId: string }> }
) {
  try {
    const auth = await requireAuth([
      'central_ministry',
      'state_government',
      'district_authority',
      'admin',
    ]);
    const { recordId } = await context.params;
    const body = await request.json();
    const input = updateRRSchema.parse(body);
    const meta = getRequestMeta(request);

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const existingRes = await client.query<{
        id: string;
        code: string;
        family_id: string;
        type: 'resettlement' | 'rehabilitation';
        status: string;
        completion_date: string | null;
      }>(
        `SELECT id, code, family_id, type, status, completion_date::text
         FROM rr_records
         WHERE id::text = $1 OR slug_id = $1 OR code = $1
         LIMIT 1
         FOR UPDATE`,
        [recordId]
      );
      const rec = existingRes.rows[0];
      if (!rec) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'R&R record not found.' }, { status: 404 });
      }

      let nextStatus = input.status;
      if (!nextStatus && input.action === 'start') {
        nextStatus = 'in-progress';
      } else if (!nextStatus && input.action === 'complete') {
        nextStatus = rec.type === 'resettlement' ? 'resettled' : 'rehabilitated';
      }

      const finalStatus = nextStatus ?? rec.status;
      const isComplete = TERMINAL_STATUSES.has(finalStatus);
      const completionIso = isComplete
        ? rec.completion_date ?? new Date().toISOString()
        : null;

      await client.query(
        `UPDATE rr_records
         SET status = $1,
             description = COALESCE($2, description),
             benefits = COALESCE($3, benefits),
             completion_date = $4
         WHERE id = $5`,
        [
          finalStatus,
          input.description ?? null,
          input.benefits ?? null,
          completionIso,
          rec.id,
        ]
      );

      if (nextStatus) {
        await client.query('UPDATE affected_families SET rr_status = $1 WHERE id = $2', [
          finalStatus,
          rec.family_id,
        ]);
      }

      if (isComplete) {
        await client.query(
          `INSERT INTO notifications (target_role, type, title, message, action_url)
           VALUES ('district_authority', 'success', 'R&R Plan Completed', $1, '/rr')`,
          [`R&R plan ${rec.code} (${rec.type}) marked as ${finalStatus}.`]
        );
      }

      await writeAuditLog(
        {
          action: isComplete ? 'COMPLETE_RR_PLAN' : 'UPDATE_RR_PLAN',
          module: 'rr',
          severity: 'info',
          entity: 'RRRecord',
          entityId: rec.code,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Updated R&R plan ${rec.code} status ${rec.status} -> ${finalStatus}`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json({
        ok: true,
        id: rec.id,
        code: rec.code,
        status: finalStatus,
        completionDate: completionIso,
      });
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
