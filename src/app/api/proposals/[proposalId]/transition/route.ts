import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';
import type { ProposalStatus, UserRole } from '@/types';

const transitionSchema = z.object({
  nextStatus: z.enum([
    'submitted',
    'under-verification',
    'verified',
    'under-approval',
    'approved',
    'rejected',
  ]),
  rejectionReason: z.string().trim().max(500).optional(),
});

const ALLOWED_TRANSITIONS: Record<string, ProposalStatus[]> = {
  draft: ['submitted'],
  submitted: ['under-verification', 'verified', 'rejected'],
  'under-verification': ['verified', 'rejected'],
  verified: ['under-approval', 'approved', 'rejected'],
  'under-approval': ['approved', 'rejected'],
};

const REQUIRED_ROLES_BY_TARGET: Record<string, UserRole[]> = {
  submitted: ['implementing_agency', 'district_authority', 'state_government', 'central_ministry', 'admin'],
  'under-verification': ['district_authority', 'state_government', 'central_ministry', 'admin'],
  verified: ['district_authority', 'state_government', 'central_ministry', 'admin'],
  'under-approval': ['state_government', 'central_ministry', 'admin'],
  approved: ['central_ministry', 'state_government', 'admin'],
  rejected: ['district_authority', 'state_government', 'central_ministry', 'admin'],
};

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ proposalId: string }> }
) {
  try {
    const auth = await requireAuth();
    const { proposalId } = await context.params;
    const body = await request.json();
    const { nextStatus, rejectionReason } = transitionSchema.parse(body);
    const meta = getRequestMeta(request);

    const allowedRoles = REQUIRED_ROLES_BY_TARGET[nextStatus] || [];
    if (!allowedRoles.includes(auth.user.role)) {
      return NextResponse.json(
        { error: `Role '${auth.user.role}' is not authorized to transition proposals to '${nextStatus}'.` },
        { status: 403 }
      );
    }

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const propRes = await client.query<{
        id: string;
        code: string;
        project_id: string;
        title: string;
        status: ProposalStatus;
        submitted_by: string | null;
      }>(
        `SELECT id, code, project_id, title, status, submitted_by
         FROM proposals
         WHERE id::text = $1 OR slug_id = $1 OR code = $1
         LIMIT 1
         FOR UPDATE`,
        [proposalId]
      );

      const prop = propRes.rows[0];
      if (!prop) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Proposal not found.' }, { status: 404 });
      }

      const validNext = ALLOWED_TRANSITIONS[prop.status] || [];
      if (!validNext.includes(nextStatus)) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: `Invalid transition from '${prop.status}' to '${nextStatus}'.` },
          { status: 409 }
        );
      }

      if (nextStatus === 'rejected' && !rejectionReason) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: 'A rejection reason is required when rejecting a proposal.' },
          { status: 400 }
        );
      }

      await client.query(
        `UPDATE proposals
         SET status = $1,
             submitted_at = CASE WHEN $1 = 'submitted' THEN COALESCE(submitted_at, now()) ELSE submitted_at END,
             verified_by = CASE WHEN $1 = 'verified' THEN $2 ELSE verified_by END,
             verified_at = CASE WHEN $1 = 'verified' THEN now() ELSE verified_at END,
             approved_by = CASE WHEN $1 = 'approved' THEN $2 ELSE approved_by END,
             approved_at = CASE WHEN $1 = 'approved' THEN now() ELSE approved_at END,
             rejection_reason = CASE WHEN $1 = 'rejected' THEN $3 ELSE rejection_reason END
         WHERE id = $4`,
        [nextStatus, auth.user.id, rejectionReason ?? null, prop.id]
      );

      if (nextStatus === 'approved') {
        await client.query(
          `UPDATE projects
           SET status = CASE WHEN status IN ('draft', 'under-review') THEN 'approved' ELSE status END
           WHERE id = $1`,
          [prop.project_id]
        );
      }

      if (prop.submitted_by) {
        await client.query(
          `INSERT INTO notifications (user_id, type, title, message, action_url)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            prop.submitted_by,
            nextStatus === 'rejected' ? 'warning' : nextStatus === 'approved' ? 'success' : 'info',
            `Proposal ${nextStatus.replace('-', ' ')}`,
            `Proposal "${prop.title}" moved to status: ${nextStatus}.`,
            `/projects/${prop.project_id}`,
          ]
        );
      }

      await writeAuditLog(
        {
          action: nextStatus === 'approved' ? 'APPROVE' : 'TRANSITION_PROPOSAL',
          module: 'proposals',
          severity: nextStatus === 'rejected' ? 'warning' : 'info',
          entity: 'Proposal',
          entityId: prop.code,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Transitioned proposal "${prop.title}" from ${prop.status} -> ${nextStatus}`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json({
        ok: true,
        proposalId: prop.id,
        previousStatus: prop.status,
        status: nextStatus,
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
