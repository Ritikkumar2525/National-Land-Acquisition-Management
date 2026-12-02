import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';
import { buildCsvResponse } from '@/lib/server/csv';
import { queryFamilies } from '@/lib/server/feature4-queries';

const dependentSchema = z.object({
  name: z.string().trim().min(2).max(160),
  relation: z.string().trim().min(2).max(60),
  age: z.coerce.number().int().min(0).max(130),
  occupationSkill: z.string().trim().max(160).optional(),
});

const createFamilySchema = z.object({
  projectId: z.string().min(1),
  parcelId: z.string().trim().optional().nullable(),
  headOfFamily: z.string().trim().min(2).max(160),
  members: z.coerce.number().int().positive().max(40),
  address: z.string().trim().min(3).max(400),
  rrStatus: z
    .enum(['identified', 'surveyed', 'plan-prepared', 'in-progress', 'resettled', 'rehabilitated', 'completed'])
    .default('identified'),
  housingPlotAllocation: z.string().trim().max(200).optional(),
  skillProgramEnrolled: z.string().trim().max(200).optional(),
  dependents: z.array(dependentSchema).optional(),
});

export async function GET(request: NextRequest) {
  try {
    await requireAuth();
    const sp = request.nextUrl.searchParams;
    const projectId = (sp.get('projectId') || '').trim();
    const rrStatus = (sp.get('rrStatus') || '').trim();
    const search = (sp.get('search') || '').trim();
    const format = (sp.get('format') || '').trim();

    const families = await queryFamilies({ projectId, rrStatus, search });

    if (format === 'csv') {
      const headers = [
        'Family Code',
        'Head of Family',
        'Project',
        'Parcel Code',
        'Members Count',
        'Address',
        'R&R Status',
        'Compensation Status',
        'Housing Allocation',
        'Skill Program',
      ];
      const rows = families.map((f) => [
        f.code,
        f.headOfFamily,
        f.projectName,
        f.parcelCode || '',
        f.members,
        f.address,
        f.rrStatus,
        f.compensationStatus,
        f.housingPlotAllocation || '',
        f.skillProgramEnrolled || '',
      ]);
      return buildCsvResponse(
        headers,
        rows,
        `nlams_affected_families_${new Date().toISOString().slice(0, 10)}.csv`
      );
    }

    const pool = getPool();
    const [projectsRes, parcelsRes] = await Promise.all([
      pool.query<{ id: string; code: string; slug_id: string | null; name: string }>(
        'SELECT id, code, slug_id, name FROM projects ORDER BY created_at ASC'
      ),
      pool.query<{
        id: string;
        code: string;
        project_id: string;
        owner_name: string;
        plot_no: string | null;
        survey_number: string;
      }>(
        'SELECT id, code, project_id, owner_name, plot_no, survey_number FROM parcels ORDER BY plot_no ASC NULLS LAST, code ASC'
      ),
    ]);

    const totalFamilies = families.length;
    const totalIndividuals = families.reduce((sum, fam) => sum + fam.members, 0);
    const rehabilitatedCount = families.filter((f) =>
      ['resettled', 'rehabilitated', 'completed'].includes(f.rrStatus)
    ).length;

    return NextResponse.json({
      families,
      aggregates: {
        totalFamilies,
        totalIndividuals,
        rehabilitatedCount,
        projectsCount: projectsRes.rows.length,
      },
      projects: projectsRes.rows.map((p) => ({ id: p.id, code: p.code, slugId: p.slug_id, name: p.name })),
      parcels: parcelsRes.rows.map((pc) => ({
        id: pc.id,
        code: pc.code,
        projectId: pc.project_id,
        ownerName: pc.owner_name,
        plotNo: pc.plot_no,
        surveyNumber: pc.survey_number,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth([
      'central_ministry',
      'state_government',
      'district_authority',
      'implementing_agency',
      'admin',
    ]);
    const body = await request.json();
    const input = createFamilySchema.parse(body);
    const meta = getRequestMeta(request);

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const projRes = await client.query<{ id: string; name: string }>(
        'SELECT id, name FROM projects WHERE id::text = $1 OR slug_id = $1 OR code = $1 LIMIT 1',
        [input.projectId]
      );
      const project = projRes.rows[0];
      if (!project) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
      }

      let resolvedParcelId: string | null = null;
      let resolvedCompStatus = 'pending';
      if (input.parcelId) {
        const parcelRes = await client.query<{ id: string; comp_status: string | null }>(
          `SELECT pc.id, c.status AS comp_status
           FROM parcels pc
           LEFT JOIN compensations c ON c.parcel_id = pc.id
           WHERE pc.id::text = $1 OR pc.slug_id = $1 OR pc.code = $1
           LIMIT 1`,
          [input.parcelId]
        );
        if (!parcelRes.rows[0]) {
          await client.query('ROLLBACK');
          return NextResponse.json({ error: 'Associated parcel not found.' }, { status: 404 });
        }
        resolvedParcelId = parcelRes.rows[0].id;
        if (parcelRes.rows[0].comp_status) {
          resolvedCompStatus = parcelRes.rows[0].comp_status;
        }
      }

      const familyId = crypto.randomUUID();
      const familyCode = `FAM-${String(Date.now()).slice(-4)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const effectiveMembers = Math.max(input.members, (input.dependents?.length ?? 0) + 1);

      await client.query(
        `INSERT INTO affected_families (
          id, code, project_id, parcel_id, head_of_family, members_count,
          address, rr_status, compensation_status, housing_plot_allocation, skill_program_enrolled
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          familyId,
          familyCode,
          project.id,
          resolvedParcelId,
          input.headOfFamily,
          effectiveMembers,
          input.address,
          input.rrStatus,
          resolvedCompStatus,
          input.housingPlotAllocation || null,
          input.skillProgramEnrolled || null,
        ]
      );

      for (const dep of input.dependents || []) {
        await client.query(
          `INSERT INTO family_members (family_id, name, relation, age, occupation_skill)
           VALUES ($1, $2, $3, $4, $5)`,
          [familyId, dep.name, dep.relation, dep.age, dep.occupationSkill || null]
        );
      }

      await writeAuditLog(
        {
          action: 'REGISTER_AFFECTED_FAMILY',
          module: 'families',
          severity: 'info',
          entity: 'AffectedFamily',
          entityId: familyCode,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Registered household ${familyCode} (${input.headOfFamily}, ${effectiveMembers} members) under ${project.name}`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json(
        { ok: true, id: familyId, code: familyCode, members: effectiveMembers },
        { status: 201 }
      );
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
