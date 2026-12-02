import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';
import { buildCsvResponse } from '@/lib/server/csv';
import { queryRRRecords } from '@/lib/server/feature4-queries';

const createRRSchema = z
  .object({
    projectId: z.string().min(1).optional(),
    parcelId: z.string().min(1).optional(),
    familyId: z.string().min(1).optional(),
    type: z.enum(['resettlement', 'rehabilitation']),
    description: z.string().trim().min(5).max(1500),
    benefits: z.array(z.string().trim().min(1).max(200)).min(1).max(20),
    status: z
      .enum(['plan-prepared', 'in-progress', 'resettled', 'rehabilitated', 'completed'])
      .default('plan-prepared'),
    startDate: z.string().optional(),
  })
  .refine((data) => Boolean(data.parcelId || data.familyId), {
    message: 'Select a parcel or affected family to initiate R&R.',
  });

export async function GET(request: NextRequest) {
  try {
    await requireAuth();
    const sp = request.nextUrl.searchParams;
    const projectId = (sp.get('projectId') || '').trim();
    const type = (sp.get('type') || '').trim();
    const status = (sp.get('status') || '').trim();
    const search = (sp.get('search') || '').trim();
    const format = (sp.get('format') || '').trim();

    const records = await queryRRRecords({ projectId, type, status, search });

    if (format === 'csv') {
      const headers = [
        'R&R Code',
        'Family Code',
        'Head of Family',
        'Project',
        'Type',
        'Status',
        'Description',
        'Entitlements / Benefits',
        'Start Date',
        'Completion Date',
      ];
      const rows = records.map((r) => [
        r.code,
        r.familyCode,
        r.headOfFamily,
        r.projectName,
        r.type,
        r.status,
        r.description,
        r.benefits.join('; '),
        r.startDate,
        r.completionDate || '',
      ]);
      return buildCsvResponse(
        headers,
        rows,
        `nlams_rr_plans_${new Date().toISOString().slice(0, 10)}.csv`
      );
    }

    const pool = getPool();
    const parcelConditions: string[] = [];
    const parcelParams: unknown[] = [];
    if (projectId && projectId !== 'all') {
      parcelParams.push(projectId);
      parcelConditions.push(`(pr.id::text = $1 OR pr.slug_id = $1 OR pr.code = $1)`);
    }
    if (search) {
      parcelParams.push(`%${search}%`);
      const idx = parcelParams.length;
      parcelConditions.push(
        `(pc.code ILIKE $${idx} OR COALESCE(pc.plot_no, '') ILIKE $${idx} OR pc.survey_number ILIKE $${idx} OR pc.owner_name ILIKE $${idx} OR COALESCE(f.head_of_family, '') ILIKE $${idx})`
      );
    }
    const parcelWhere = parcelConditions.length > 0 ? `WHERE ${parcelConditions.join(' AND ')}` : '';

    const [familiesRes, projectsRes, parcelsRes] = await Promise.all([
      pool.query<{
        id: string;
        code: string;
        head_of_family: string;
        parcel_id: string | null;
        project_id: string;
        project_name: string;
      }>(
        `SELECT f.id, f.code, f.head_of_family, f.parcel_id, f.project_id, pr.name AS project_name
         FROM affected_families f
         INNER JOIN projects pr ON pr.id = f.project_id
         ORDER BY pr.name ASC, f.code ASC`
      ),
      pool.query<{ id: string; code: string; slug_id: string | null; name: string }>(
        'SELECT id, code, slug_id, name FROM projects ORDER BY created_at ASC'
      ),
      pool.query<{
        id: string;
        code: string;
        plot_no: string | null;
        survey_number: string;
        owner_name: string;
        area_acres: string;
        parcel_status: string;
        project_id: string;
        project_code: string;
        project_name: string;
        family_id: string | null;
        family_code: string | null;
        head_of_family: string | null;
        rr_id: string | null;
        rr_code: string | null;
        rr_status: string | null;
        rr_type: 'resettlement' | 'rehabilitation' | null;
      }>(
        `SELECT
          pc.id, pc.code, pc.plot_no, pc.survey_number, pc.owner_name, pc.area_acres::text,
          pc.status AS parcel_status, pc.project_id, pr.code AS project_code, pr.name AS project_name,
          f.id AS family_id, f.code AS family_code, f.head_of_family,
          rr.id AS rr_id, rr.code AS rr_code, rr.status AS rr_status, rr.type AS rr_type
         FROM parcels pc
         INNER JOIN projects pr ON pr.id = pc.project_id
         LEFT JOIN LATERAL (
           SELECT id, code, head_of_family
           FROM affected_families
           WHERE parcel_id = pc.id
           ORDER BY created_at ASC
           LIMIT 1
         ) f ON true
         LEFT JOIN LATERAL (
           SELECT id, code, status, type
           FROM rr_records
           WHERE family_id = f.id
           ORDER BY created_at DESC
           LIMIT 1
         ) rr ON true
         ${parcelWhere}
         ORDER BY pr.name ASC, pc.plot_no ASC NULLS LAST, pc.code ASC`,
        parcelParams
      ),
    ]);

    const totalRecords = records.length;
    const resettlementCount = records.filter((r) => r.type === 'resettlement').length;
    const rehabCount = records.filter((r) => r.type === 'rehabilitation').length;
    const completedCount = records.filter((r) =>
      ['resettled', 'rehabilitated', 'completed'].includes(r.status)
    ).length;

    return NextResponse.json({
      records,
      aggregates: { totalRecords, resettlementCount, rehabCount, completedCount },
      families: familiesRes.rows.map((f) => ({
        id: f.id,
        code: f.code,
        headOfFamily: f.head_of_family,
        parcelId: f.parcel_id,
        projectId: f.project_id,
        projectName: f.project_name,
      })),
      parcels: parcelsRes.rows.map((p) => ({
        id: p.id,
        code: p.code,
        plotNo: p.plot_no,
        surveyNumber: p.survey_number,
        ownerName: p.owner_name,
        areaAcres: Number(p.area_acres),
        parcelStatus: p.parcel_status,
        projectId: p.project_id,
        projectCode: p.project_code,
        projectName: p.project_name,
        familyId: p.family_id,
        familyCode: p.family_code,
        headOfFamily: p.head_of_family,
        rrRecordId: p.rr_id,
        rrCode: p.rr_code,
        rrStatus: p.rr_status,
        rrType: p.rr_type,
      })),
      projects: projectsRes.rows.map((p) => ({
        id: p.id,
        code: p.code,
        slugId: p.slug_id,
        name: p.name,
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
    const input = createRRSchema.parse(body);
    const meta = getRequestMeta(request);

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      let fam: {
        id: string;
        code: string;
        project_id: string;
        head_of_family: string;
        rr_status: string;
      } | null = null;

      if (input.parcelId) {
        const parcelRes = await client.query<{
          id: string;
          code: string;
          project_id: string;
          locality: string;
          owner_name: string;
        }>(
          `SELECT id, code, project_id, locality, owner_name
           FROM parcels
           WHERE id::text = $1 OR slug_id = $1 OR code = $1
           LIMIT 1
           FOR UPDATE`,
          [input.parcelId]
        );
        const parcel = parcelRes.rows[0];
        if (!parcel) {
          await client.query('ROLLBACK');
          return NextResponse.json({ error: 'Parcel not found.' }, { status: 404 });
        }
        if (input.projectId && input.projectId !== parcel.project_id) {
          await client.query('ROLLBACK');
          return NextResponse.json({ error: 'Selected parcel does not belong to the chosen project.' }, { status: 400 });
        }

        if (input.familyId) {
          const explicitFamRes = await client.query<{
            id: string;
            code: string;
            project_id: string;
            head_of_family: string;
            rr_status: string;
          }>(
            `SELECT id, code, project_id, head_of_family, rr_status
             FROM affected_families
             WHERE (id::text = $1 OR slug_id = $1 OR code = $1)
               AND project_id = $2
             LIMIT 1
             FOR UPDATE`,
            [input.familyId, parcel.project_id]
          );
          fam = explicitFamRes.rows[0] ?? null;
        }

        if (!fam) {
          const linkedFamRes = await client.query<{
            id: string;
            code: string;
            project_id: string;
            head_of_family: string;
            rr_status: string;
          }>(
            `SELECT id, code, project_id, head_of_family, rr_status
             FROM affected_families
             WHERE parcel_id = $1
             ORDER BY created_at ASC
             LIMIT 1
             FOR UPDATE`,
            [parcel.id]
          );
          fam = linkedFamRes.rows[0] ?? null;
        }

        if (!fam) {
          const newFamId = crypto.randomUUID();
          const newFamCode = `FAM-${String(Date.now()).slice(-4)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
          const insertedFam = await client.query<{
            id: string;
            code: string;
            project_id: string;
            head_of_family: string;
            rr_status: string;
          }>(
            `INSERT INTO affected_families (
              id, code, project_id, parcel_id, head_of_family, members_count,
              address, rr_status, compensation_status, source_key
            )
            VALUES ($1, $2, $3, $4, $5, 1, $6, $7, 'pending', $8)
            RETURNING id, code, project_id, head_of_family, rr_status`,
            [
              newFamId,
              newFamCode,
              parcel.project_id,
              parcel.id,
              parcel.owner_name,
              parcel.locality || 'Recorded Estate',
              input.status,
              `rr-parcel:${parcel.id}`,
            ]
          );
          fam = insertedFam.rows[0];
          await client.query(
            `INSERT INTO family_members (family_id, name, relation, age, occupation_skill)
             VALUES ($1, $2, 'Primary Holder', NULL, 'Recorded Landholder')`,
            [fam.id, parcel.owner_name]
          );
        }
      } else if (input.familyId) {
        const famRes = await client.query<{
          id: string;
          code: string;
          project_id: string;
          head_of_family: string;
          rr_status: string;
        }>(
          `SELECT id, code, project_id, head_of_family, rr_status
           FROM affected_families
           WHERE id::text = $1 OR slug_id = $1 OR code = $1
           LIMIT 1
           FOR UPDATE`,
          [input.familyId]
        );
        fam = famRes.rows[0] ?? null;
      }

      if (!fam) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Family or parcel not found.' }, { status: 404 });
      }
      if (input.projectId && input.projectId !== fam.project_id) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Selected family does not belong to the chosen project.' }, { status: 400 });
      }

      const rrId = crypto.randomUUID();
      const rrCode = `RR-${String(Date.now()).slice(-4)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const startIso = input.startDate ? new Date(input.startDate).toISOString() : new Date().toISOString();
      const isDone = ['resettled', 'rehabilitated', 'completed'].includes(input.status);
      const completionIso = isDone ? new Date().toISOString() : null;

      await client.query(
        `INSERT INTO rr_records (
          id, code, family_id, project_id, type, description,
          status, benefits, start_date, completion_date
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          rrId,
          rrCode,
          fam.id,
          fam.project_id,
          input.type,
          input.description,
          input.status,
          input.benefits,
          startIso,
          completionIso,
        ]
      );

      // Promote family R&R status if still in early stage
      if (['identified', 'surveyed'].includes(fam.rr_status) || isDone) {
        await client.query('UPDATE affected_families SET rr_status = $1 WHERE id = $2', [
          input.status,
          fam.id,
        ]);
      }

      await writeAuditLog(
        {
          action: 'INITIATE_RR_PLAN',
          module: 'rr',
          severity: 'info',
          entity: 'RRRecord',
          entityId: rrCode,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Initiated ${input.type} plan ${rrCode} for ${fam.head_of_family} (${fam.code})`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json({ ok: true, id: rrId, code: rrCode, status: input.status }, { status: 201 });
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
