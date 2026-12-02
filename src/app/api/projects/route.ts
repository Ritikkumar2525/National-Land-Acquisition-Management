import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';

const createProjectSchema = z.object({
  name: z.string().trim().min(3, 'Project name must be at least 3 characters.').max(180),
  description: z.string().trim().min(5, 'Description is required.').max(2000),
  state: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80).default('Central District'),
  totalArea: z.coerce.number().positive('Target area must be positive.'),
  budget: z.coerce.number().nonnegative('Budget cannot be negative.').default(0),
  organizationId: z.string().uuid().optional(),
  startDate: z.string().optional(),
  estimatedCompletion: z.string().optional(),
  createInitialProposal: z.boolean().default(false),
  proposalTitle: z.string().trim().max(200).optional(),
});

export async function GET(request: NextRequest) {
  try {
    await requireAuth();
    const sp = request.nextUrl.searchParams;
    const search = (sp.get('search') || '').trim();
    const status = (sp.get('status') || '').trim();
    const state = (sp.get('state') || '').trim();
    const sort = sp.get('sort') || 'newest';

    const pool = getPool();
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(p.name ILIKE $${idx} OR p.code ILIKE $${idx} OR p.district ILIKE $${idx} OR p.state ILIKE $${idx} OR COALESCE(p.slug_id, '') ILIKE $${idx})`
      );
    }

    if (status && status !== 'all') {
      params.push(status);
      conditions.push(`p.status = $${params.length}`);
    }

    if (state && state !== 'all') {
      params.push(state);
      conditions.push(`p.state ILIKE $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderBy = 'p.created_at DESC';
    if (sort === 'area') orderBy = 'p.total_area_acres DESC';
    else if (sort === 'budget') orderBy = 'p.budget_inr DESC';
    else if (sort === 'progress') {
      orderBy =
        'CASE WHEN p.total_area_acres > 0 THEN p.acquired_area_acres / p.total_area_acres ELSE 0 END DESC';
    }

    const [projectsRes, orgsRes] = await Promise.all([
      pool.query<{
        id: string;
        code: string;
        slug_id: string | null;
        name: string;
        description: string;
        state: string;
        district: string;
        status: string;
        total_area_acres: string;
        acquired_area_acres: string;
        total_parcels_target: number;
        total_families_target: number;
        budget_inr: string;
        budget_spent_inr: string;
        start_date: string | null;
        estimated_completion: string | null;
        created_at: string;
        updated_at: string;
        org_id: string;
        org_name: string;
        org_type: string;
        org_state: string | null;
        org_district: string | null;
        parcels_count: string;
        families_count: string;
        proposals_count: string;
        open_findings_count: string;
      }>(
        `SELECT
          p.id, p.code, p.slug_id, p.name, p.description, p.state, p.district, p.status,
          p.total_area_acres::text, p.acquired_area_acres::text,
          p.total_parcels_target, p.total_families_target,
          p.budget_inr::text, p.budget_spent_inr::text,
          p.start_date::text, p.estimated_completion::text,
          p.created_at::text, p.updated_at::text,
          o.id AS org_id, o.name AS org_name, o.type AS org_type, o.state AS org_state, o.district AS org_district,
          (SELECT COUNT(*)::text FROM parcels pc WHERE pc.project_id = p.id) AS parcels_count,
          (SELECT COUNT(*)::text FROM affected_families af WHERE af.project_id = p.id) AS families_count,
          (SELECT COUNT(*)::text FROM proposals pr WHERE pr.project_id = p.id) AS proposals_count,
          (SELECT COUNT(*)::text FROM ai_findings f WHERE f.project_id = p.id AND f.status = 'open') AS open_findings_count
        FROM projects p
        INNER JOIN organizations o ON o.id = p.organization_id
        ${whereClause}
        ORDER BY ${orderBy}`,
        params
      ),
      pool.query<{
        id: string;
        code: string;
        name: string;
        type: string;
        state: string | null;
        district: string | null;
      }>('SELECT id, code, name, type, state, district FROM organizations ORDER BY name ASC'),
    ]);

    return NextResponse.json({
      projects: projectsRes.rows.map((r) => ({
        id: r.id,
        code: r.code,
        slugId: r.slug_id,
        name: r.name,
        description: r.description,
        state: r.state,
        district: r.district,
        status: r.status,
        totalArea: Number(r.total_area_acres),
        acquiredArea: Number(r.acquired_area_acres),
        areaAcquired: Number(r.acquired_area_acres),
        totalParcels: Math.max(r.total_parcels_target, Number(r.parcels_count)),
        parcelsCount: Number(r.parcels_count),
        totalFamilies: Math.max(r.total_families_target, Number(r.families_count)),
        familiesAffected: Math.max(r.total_families_target, Number(r.families_count)),
        totalCompensation: Number(r.budget_inr),
        budget: Number(r.budget_inr),
        budgetSpent: Number(r.budget_spent_inr),
        proposalsCount: Number(r.proposals_count),
        openFindingsCount: Number(r.open_findings_count),
        startDate: r.start_date,
        estimatedCompletion: r.estimated_completion,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        organization: {
          id: r.org_id,
          name: r.org_name,
          type: r.org_type,
          state: r.org_state ?? undefined,
          district: r.org_district ?? undefined,
        },
        proposals: [],
      })),
      organizations: orgsRes.rows,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();
    const body = await request.json();
    const input = createProjectSchema.parse(body);
    const meta = getRequestMeta(request);

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const orgId = input.organizationId ?? auth.user.organization.id;
      const projectId = crypto.randomUUID();
      const shortHex = crypto.randomBytes(2).toString('hex').toUpperCase();
      const projectCode = `PRJ-${shortHex}-${String(Date.now()).slice(-4)}`;
      const projectStatus = input.createInitialProposal ? 'under-review' : 'draft';

      const inserted = await client.query<{
        id: string;
        code: string;
        created_at: string;
      }>(
        `INSERT INTO projects (
          id, code, name, description, state, district, status,
          total_area_acres, acquired_area_acres, budget_inr, organization_id,
          start_date, estimated_completion
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, $9, $10, COALESCE($11::date, CURRENT_DATE), $12::date)
        RETURNING id, code, created_at::text`,
        [
          projectId,
          projectCode,
          input.name,
          input.description,
          input.state,
          input.district,
          projectStatus,
          input.totalArea,
          input.budget,
          orgId,
          input.startDate || null,
          input.estimatedCompletion || null,
        ]
      );

      let proposal: Record<string, unknown> | null = null;
      if (input.createInitialProposal) {
        const proposalId = crypto.randomUUID();
        const proposalCode = `PROP-${shortHex}-${String(Date.now()).slice(-4)}`;
        const title = input.proposalTitle || `${input.name} — Initial Acquisition Proposal`;

        await client.query(
          `INSERT INTO proposals (
            id, code, project_id, title, description,
            land_requirement_acres, estimated_budget_inr, status,
            submitted_by, submitted_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, 'submitted', $8, now())`,
          [
            proposalId,
            proposalCode,
            projectId,
            title,
            input.description,
            input.totalArea,
            input.budget,
            auth.user.id,
          ]
        );

        await client.query(
          `INSERT INTO notifications (target_role, type, title, message, action_url)
           VALUES ('central_ministry', 'action', 'New Project Proposal', $1, $2)`,
          [
            `New land acquisition proposal "${input.name}" (${input.totalArea} acres) submitted for review.`,
            `/projects/${projectId}`,
          ]
        );

        proposal = {
          id: proposalId,
          code: proposalCode,
          title,
          status: 'submitted',
          landRequirement: input.totalArea,
        };
      }

      await writeAuditLog(
        {
          action: input.createInitialProposal ? 'SUBMIT_PROPOSAL' : 'CREATE_PROJECT',
          module: input.createInitialProposal ? 'proposals' : 'projects',
          severity: 'info',
          entity: 'Project',
          entityId: projectCode,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Created project "${input.name}" in ${input.district}, ${input.state} (${input.totalArea} acres)`,
          metadata: { projectId, projectCode, proposalCreated: Boolean(proposal) },
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');

      return NextResponse.json(
        {
          ok: true,
          project: {
            id: inserted.rows[0].id,
            code: inserted.rows[0].code,
            name: input.name,
            state: input.state,
            district: input.district,
            status: projectStatus,
            totalArea: input.totalArea,
            acquiredArea: 0,
            budget: input.budget,
            createdAt: inserted.rows[0].created_at,
          },
          proposal,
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
