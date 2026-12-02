import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';

const updateProjectSchema = z.object({
  name: z.string().trim().min(3).max(180).optional(),
  description: z.string().trim().min(5).max(2000).optional(),
  status: z
    .enum(['draft', 'active', 'under-review', 'approved', 'in-progress', 'completed', 'closed'])
    .optional(),
  totalArea: z.coerce.number().positive().optional(),
  budget: z.coerce.number().nonnegative().optional(),
});

async function resolveProjectRow(identifier: string) {
  const pool = getPool();
  const res = await pool.query<{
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
  }>(
    `SELECT
      p.id, p.code, p.slug_id, p.name, p.description, p.state, p.district, p.status,
      p.total_area_acres::text, p.acquired_area_acres::text,
      p.total_parcels_target, p.total_families_target,
      p.budget_inr::text, p.budget_spent_inr::text,
      p.start_date::text, p.estimated_completion::text,
      p.created_at::text, p.updated_at::text,
      o.id AS org_id, o.name AS org_name, o.type AS org_type, o.state AS org_state, o.district AS org_district
    FROM projects p
    INNER JOIN organizations o ON o.id = p.organization_id
    WHERE p.id::text = $1 OR p.slug_id = $1 OR p.code = $1
    LIMIT 1`,
    [identifier]
  );
  return res.rows[0] ?? null;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    await requireAuth();
    const { projectId } = await context.params;
    const project = await resolveProjectRow(projectId);

    if (!project) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }

    const pool = getPool();
    const [proposalsRes, parcelsRes, docsRes, findingsRes, compRes, familiesRes, updatesRes] =
      await Promise.all([
        pool.query<{
          id: string;
          code: string;
          title: string;
          description: string;
          land_requirement_acres: string;
          estimated_budget_inr: string;
          status: string;
          submitted_at: string | null;
          verified_at: string | null;
          approved_at: string | null;
          submitted_by_name: string | null;
        }>(
          `SELECT
            pr.id, pr.code, pr.title, pr.description,
            pr.land_requirement_acres::text, pr.estimated_budget_inr::text,
            pr.status, pr.submitted_at::text, pr.verified_at::text, pr.approved_at::text,
            u.name AS submitted_by_name
          FROM proposals pr
          LEFT JOIN users u ON u.id = pr.submitted_by
          WHERE pr.project_id = $1
          ORDER BY pr.created_at DESC`,
          [project.id]
        ),
        pool.query<{
          id: string;
          code: string;
          locality: string;
          survey_number: string;
          land_type: string;
          area_acres: string;
          gis_calculated_acres: string | null;
          status: string;
          owner_name: string;
          kyc_verified: boolean;
          centroid_lng: number;
          centroid_lat: number;
        }>(
          `SELECT
            id, code, locality, survey_number, land_type,
            area_acres::text, gis_calculated_acres::text, status,
            owner_name, kyc_verified, centroid_lng, centroid_lat
          FROM parcels
          WHERE project_id = $1
          ORDER BY code ASC`,
          [project.id]
        ),
        pool.query<{
          id: string;
          code: string;
          name: string;
          type: string;
          category: string;
          size_bytes: string;
          ai_status: string;
          current_version: number;
          uploaded_at: string;
          uploaded_by_name: string | null;
        }>(
          `SELECT
            d.id, d.code, d.name, d.type, d.category, d.size_bytes::text,
            d.ai_status, d.current_version, d.uploaded_at::text,
            u.name AS uploaded_by_name
          FROM documents d
          LEFT JOIN users u ON u.id = d.uploaded_by
          WHERE d.project_id = $1
          ORDER BY d.uploaded_at DESC`,
          [project.id]
        ),
        pool.query<{
          id: string;
          code: string;
          run_id: string;
          type: string;
          severity: string;
          title: string;
          description: string;
          recommendation: string;
          status: string;
          evidence: Record<string, unknown>;
          doc_code: string;
          doc_name: string;
        }>(
          `SELECT
            f.id, f.code, f.run_id, f.type, f.severity, f.title, f.description,
            f.recommendation, f.status, f.evidence, d.code AS doc_code, d.name AS doc_name
          FROM ai_findings f
          INNER JOIN documents d ON d.id = f.document_id
          WHERE f.project_id = $1
          ORDER BY f.created_at DESC`,
          [project.id]
        ),
        pool.query<{
          id: string;
          code: string;
          parcel_code: string;
          owner_name: string;
          assessed_amount_inr: string;
          disbursed_amount_inr: string;
          status: string;
          payment_method: string;
          utr_number: string | null;
        }>(
          `SELECT
            c.id, c.code, pc.code AS parcel_code, c.owner_name,
            c.assessed_amount_inr::text, c.disbursed_amount_inr::text,
            c.status, c.payment_method, c.utr_number
          FROM compensations c
          INNER JOIN parcels pc ON pc.id = c.parcel_id
          WHERE c.project_id = $1
          ORDER BY c.created_at DESC`,
          [project.id]
        ),
        pool.query<{
          id: string;
          code: string;
          head_of_family: string;
          members_count: number;
          address: string;
          rr_status: string;
          compensation_status: string;
          parcel_code: string | null;
        }>(
          `SELECT
            af.id, af.code, af.head_of_family, af.members_count, af.address,
            af.rr_status, af.compensation_status, pc.code AS parcel_code
          FROM affected_families af
          LEFT JOIN parcels pc ON pc.id = af.parcel_id
          WHERE af.project_id = $1
          ORDER BY af.code ASC`,
          [project.id]
        ),
        pool.query<{
          id: string;
          action: string;
          details: string;
          user_name: string;
          created_at: string;
        }>(
          `SELECT id, action, details, user_name, created_at::text
           FROM audit_logs
           WHERE entity_id = $1 OR entity_id = $2 OR entity_id = COALESCE($3, '')
              OR details ILIKE $4
           ORDER BY created_at DESC
           LIMIT 10`,
          [project.id, project.code, project.slug_id, `%${project.name}%`]
        ),
      ]);

    return NextResponse.json({
      project: {
        id: project.id,
        code: project.code,
        slugId: project.slug_id,
        name: project.name,
        description: project.description,
        state: project.state,
        district: project.district,
        status: project.status,
        totalArea: Number(project.total_area_acres),
        areaAcquired: Number(project.acquired_area_acres),
        acquiredArea: Number(project.acquired_area_acres),
        budget: Number(project.budget_inr),
        budgetSpent: Number(project.budget_spent_inr),
        totalCompensation: Number(project.budget_inr),
        parcelsCount: Math.max(project.total_parcels_target, parcelsRes.rows.length),
        totalParcels: Math.max(project.total_parcels_target, parcelsRes.rows.length),
        familiesAffected: Math.max(project.total_families_target, familiesRes.rows.length),
        totalFamilies: Math.max(project.total_families_target, familiesRes.rows.length),
        startDate: project.start_date || project.created_at,
        estimatedCompletion: project.estimated_completion,
        createdAt: project.created_at,
        updatedAt: project.updated_at,
        organization: {
          id: project.org_id,
          name: project.org_name,
          type: project.org_type,
          state: project.org_state ?? undefined,
          district: project.org_district ?? undefined,
        },
      },
      proposals: proposalsRes.rows.map((pr) => ({
        id: pr.id,
        code: pr.code,
        title: pr.title,
        description: pr.description,
        landRequirement: Number(pr.land_requirement_acres),
        estimatedBudget: Number(pr.estimated_budget_inr),
        status: pr.status,
        submittedBy: pr.submitted_by_name || 'Agency User',
        submittedAt: pr.submitted_at,
        verifiedAt: pr.verified_at,
        approvedAt: pr.approved_at,
      })),
      parcels: parcelsRes.rows.map((pc) => ({
        id: pc.id,
        code: pc.code,
        locality: pc.locality,
        surveyNumber: pc.survey_number,
        type: pc.land_type,
        area: `${Number(pc.area_acres).toFixed(2)} acres`,
        areaAcres: Number(pc.area_acres),
        gisCalculatedAcres: pc.gis_calculated_acres ? Number(pc.gis_calculated_acres) : null,
        status: pc.status,
        owner: pc.owner_name,
        aadharVerified: pc.kyc_verified,
        coordinates: [pc.centroid_lng, pc.centroid_lat],
      })),
      documents: docsRes.rows.map((d) => ({
        id: d.id,
        code: d.code,
        name: d.name,
        type: d.type,
        category: d.category,
        size: Number(d.size_bytes),
        aiStatus: d.ai_status,
        versionsCount: d.current_version,
        uploadedBy: d.uploaded_by_name || 'System',
        date: d.uploaded_at.slice(0, 10),
      })),
      aiFindings: findingsRes.rows.map((f) => ({
        id: f.id,
        code: f.code,
        runId: f.run_id,
        type: f.type,
        severity: f.severity.toUpperCase(),
        title: f.title,
        desc: f.description,
        recommendation: f.recommendation,
        status: f.status,
        docId: `${f.doc_code} (${f.doc_name})`,
        evidence: f.evidence,
      })),
      compensation: compRes.rows.map((c) => ({
        id: c.id,
        code: c.code,
        parcelId: c.parcel_code,
        ownerName: c.owner_name,
        assessedAmount: Number(c.assessed_amount_inr),
        disbursedAmount: Number(c.disbursed_amount_inr),
        status: c.status,
        method: c.payment_method,
        utrNumber: c.utr_number,
      })),
      families: familiesRes.rows.map((f) => ({
        id: f.id,
        code: f.code,
        headOfFamily: f.head_of_family,
        members: f.members_count,
        address: f.address,
        rrStatus: f.rr_status,
        compensationStatus: f.compensation_status,
        parcelCode: f.parcel_code,
      })),
      recentUpdates: updatesRes.rows.map((u) => ({
        id: u.id,
        title: u.details,
        action: u.action,
        userName: u.user_name,
        time: u.created_at,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const auth = await requireAuth([
      'central_ministry',
      'state_government',
      'district_authority',
      'admin',
    ]);
    const { projectId } = await context.params;
    const body = await request.json();
    const input = updateProjectSchema.parse(body);
    const meta = getRequestMeta(request);

    const existing = await resolveProjectRow(projectId);
    if (!existing) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const updates: string[] = [];
      const values: unknown[] = [];

      if (input.name !== undefined) {
        values.push(input.name);
        updates.push(`name = $${values.length}`);
      }
      if (input.description !== undefined) {
        values.push(input.description);
        updates.push(`description = $${values.length}`);
      }
      if (input.status !== undefined) {
        values.push(input.status);
        updates.push(`status = $${values.length}`);
      }
      if (input.totalArea !== undefined) {
        values.push(input.totalArea);
        updates.push(`total_area_acres = $${values.length}`);
      }
      if (input.budget !== undefined) {
        values.push(input.budget);
        updates.push(`budget_inr = $${values.length}`);
      }

      if (updates.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'No fields provided to update.' }, { status: 400 });
      }

      values.push(existing.id);
      await client.query(
        `UPDATE projects SET ${updates.join(', ')} WHERE id = $${values.length}`,
        values
      );

      await writeAuditLog(
        {
          action: 'UPDATE_PROJECT',
          module: 'projects',
          severity: 'info',
          entity: 'Project',
          entityId: existing.code,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Updated project ${existing.name}`,
          metadata: { changes: input },
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json({ ok: true, id: existing.id });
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
