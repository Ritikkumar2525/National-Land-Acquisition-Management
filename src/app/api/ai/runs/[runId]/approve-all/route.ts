import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ runId: string }> }
) {
  try {
    const auth = await requireAuth([
      'central_ministry',
      'state_government',
      'district_authority',
      'admin',
    ]);
    const { runId } = await context.params;
    const meta = getRequestMeta(request);

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const runRes = await client.query<{
        id: string;
        code: string;
        document_id: string;
        document_name: string;
      }>(
        `SELECT ar.id, ar.code, ar.document_id, d.name AS document_name
         FROM ai_runs ar
         INNER JOIN documents d ON d.id = ar.document_id
         WHERE ar.id::text = $1 OR ar.slug_id = $1 OR ar.code = $1
         LIMIT 1
         FOR UPDATE`,
        [runId]
      );
      const run = runRes.rows[0];
      if (!run) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'AI run not found.' }, { status: 404 });
      }

      const updRes = await client.query<{ id: string }>(
        `UPDATE ai_findings
         SET status = 'resolved',
             resolution_action = 'accept_system',
             resolved_by = $1,
             resolved_at = now(),
             resolution_note = 'Batch approved system registry values across all findings.'
         WHERE run_id = $2 AND status = 'open'
         RETURNING id`,
        [auth.user.id, run.id]
      );

      await client.query(
        `UPDATE ai_run_steps
         SET status = 'completed', completed_at = COALESCE(completed_at, now())
         WHERE run_id = $1 AND step_key = 'review'`,
        [run.id]
      );

      await client.query(`UPDATE documents SET ai_status = 'verified' WHERE id = $1`, [
        run.document_id,
      ]);

      await client.query(
        `INSERT INTO notifications (target_role, type, title, message, action_url)
         VALUES ('district_authority', 'success', 'AI Findings Batch Approved', $1, $2)`,
        [
          `Approved ${updRes.rowCount ?? 0} finding(s) for ${run.document_name} (${run.code}).`,
          `/ai-review?runId=${run.id}`,
        ]
      );

      await writeAuditLog(
        {
          action: 'BATCH_APPROVE_FINDINGS',
          module: 'ai',
          severity: 'info',
          entity: 'AIRun',
          entityId: run.code,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Batch approved ${updRes.rowCount ?? 0} open finding(s) on ${run.document_name} (${run.code})`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json({
        ok: true,
        runId: run.id,
        resolvedCount: updRes.rowCount ?? 0,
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
