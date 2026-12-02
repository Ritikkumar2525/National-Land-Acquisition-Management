import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';

const createProposalSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(2000),
  landRequirement: z.coerce.number().positive(),
  estimatedBudget: z.coerce.number().nonnegative().default(0),
  submitImmediately: z.boolean().default(true),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const auth = await requireAuth();
    const { projectId } = await context.params;
    const body = await request.json();
    const input = createProposalSchema.parse(body);
    const meta = getRequestMeta(request);

    const pool = getPool();
    const projRes = await pool.query<{ id: string; code: string; name: string }>(
      'SELECT id, code, name FROM projects WHERE id::text = $1 OR slug_id = $1 OR code = $1 LIMIT 1',
      [projectId]
    );
    const project = projRes.rows[0];
    if (!project) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }

    const proposalId = crypto.randomUUID();
    const proposalCode = `PROP-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${String(Date.now()).slice(-4)}`;
    const status = input.submitImmediately ? 'submitted' : 'draft';

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      await client.query(
        `INSERT INTO proposals (
          id, code, project_id, title, description,
          land_requirement_acres, estimated_budget_inr, status,
          submitted_by, submitted_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          proposalId,
          proposalCode,
          project.id,
          input.title,
          input.description,
          input.landRequirement,
          input.estimatedBudget,
          status,
          auth.user.id,
          input.submitImmediately ? new Date().toISOString() : null,
        ]
      );

      if (input.submitImmediately) {
        await client.query(
          `INSERT INTO notifications (target_role, type, title, message, action_url)
           VALUES ('district_authority', 'action', 'Proposal Submitted', $1, $2)`,
          [
            `Proposal "${input.title}" submitted for ${project.name}.`,
            `/projects/${project.id}`,
          ]
        );
      }

      await writeAuditLog(
        {
          action: input.submitImmediately ? 'SUBMIT_PROPOSAL' : 'CREATE_PROPOSAL',
          module: 'proposals',
          severity: 'info',
          entity: 'Proposal',
          entityId: proposalCode,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Created proposal "${input.title}" (${status}) under ${project.name}`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json(
        {
          ok: true,
          proposal: {
            id: proposalId,
            code: proposalCode,
            title: input.title,
            status,
            landRequirement: input.landRequirement,
          },
        },
        { status: 201 }
      );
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
