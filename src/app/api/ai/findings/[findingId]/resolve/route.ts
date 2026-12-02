import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';

const resolveSchema = z.object({
  action: z.enum(['accept_system', 'override_with_doc', 'dismiss', 'dismissed', 'manual_note']),
  note: z.string().trim().max(1000).optional(),
});

const ALLOWED_OVERRIDES: Record<string, Record<string, 'number' | 'string'>> = {
  projects: {
    total_area_acres: 'number',
    budget_inr: 'number',
  },
  parcels: {
    area_acres: 'number',
    owner_name: 'string',
  },
};

export async function POST(
  request: Request,
  context: { params: Promise<{ findingId: string }> }
) {
  try {
    const auth = await requireAuth([
      'central_ministry',
      'state_government',
      'district_authority',
      'admin',
    ]);
    const { findingId } = await context.params;
    const body = await request.json();
    const { action, note } = resolveSchema.parse(body);
    const meta = getRequestMeta(request);

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const findRes = await client.query<{
        id: string;
        code: string;
        title: string;
        status: string;
        project_id: string;
        document_id: string;
        evidence: Record<string, unknown>;
      }>(
        `SELECT id, code, title, status, project_id, document_id, evidence
         FROM ai_findings
         WHERE id::text = $1 OR slug_id = $1 OR code = $1
         LIMIT 1
         FOR UPDATE`,
        [findingId]
      );

      const finding = findRes.rows[0];
      if (!finding) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Finding not found.' }, { status: 404 });
      }

      let overrideApplied = false;
      if (action === 'override_with_doc') {
        const ev = finding.evidence || {};
        const entity = typeof ev.targetEntity === 'string' ? ev.targetEntity : '';
        const entityId = typeof ev.targetEntityId === 'string' ? ev.targetEntityId : '';
        const column = typeof ev.targetColumn === 'string' ? ev.targetColumn : '';
        const value = ev.suggestedOverrideValue;
        const colType = ALLOWED_OVERRIDES[entity]?.[column];

        if (colType && entityId && value !== undefined && value !== null) {
          if (colType === 'number') {
            const numericVal = Number(value);
            if (Number.isFinite(numericVal) && numericVal > 0) {
              await client.query(
                `UPDATE ${entity} SET ${column} = $1 WHERE id::text = $2 OR code = $2`,
                [numericVal, entityId]
              );
              overrideApplied = true;
            }
          } else {
            await client.query(
              `UPDATE ${entity} SET ${column} = $1 WHERE id::text = $2 OR code = $2`,
              [String(value), entityId]
            );
            overrideApplied = true;
          }
        }
      }

      const isDismiss = action === 'dismiss' || action === 'dismissed';
      const nextStatus = isDismiss ? 'dismissed' : 'resolved';
      const resolutionAction = isDismiss ? 'dismissed' : action;
      const resolutionNote =
        note ||
        (action === 'accept_system'
          ? 'Accepted authoritative system registry value.'
          : action === 'override_with_doc'
            ? overrideApplied
              ? 'Overrode system registry with extracted document value.'
              : 'Marked resolved using document value.'
            : 'Dismissed by reviewer.');

      await client.query(
        `UPDATE ai_findings
         SET status = $1,
             resolution_action = $2,
             resolved_by = $3,
             resolved_at = now(),
             resolution_note = $4
         WHERE id = $5`,
        [nextStatus, resolutionAction, auth.user.id, resolutionNote, finding.id]
      );

      const remRes = await client.query<{ open_count: string }>(
        `SELECT COUNT(*)::text AS open_count
         FROM ai_findings
         WHERE document_id = $1 AND status = 'open'`,
        [finding.document_id]
      );
      if (Number(remRes.rows[0]?.open_count || 0) === 0) {
        await client.query(`UPDATE documents SET ai_status = 'verified' WHERE id = $1`, [
          finding.document_id,
        ]);
        await client.query(
          `UPDATE ai_run_steps
           SET status = 'completed', completed_at = COALESCE(completed_at, now())
           WHERE run_id = (SELECT run_id FROM ai_findings WHERE id = $1)
             AND step_key = 'review'`,
          [finding.id]
        );
      }

      await writeAuditLog(
        {
          action: 'RESOLVE_FINDING',
          module: 'ai',
          severity: 'info',
          entity: 'AIFinding',
          entityId: finding.code,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `${finding.title} — ${resolutionNote}`,
          metadata: { findingId: finding.id, action, overrideApplied },
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json({
        ok: true,
        findingId: finding.id,
        status: nextStatus,
        overrideApplied,
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
