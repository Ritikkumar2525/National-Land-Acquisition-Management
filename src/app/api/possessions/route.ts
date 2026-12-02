import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';
import { buildCsvResponse } from '@/lib/server/csv';
import { promoteParcelStatus } from '@/lib/server/parcel-sync';
import { queryPossessions } from '@/lib/server/feature4-queries';

const createPossessionSchema = z.object({
  projectId: z.string().min(1).optional(),
  parcelId: z.string().min(1),
  authority: z.string().trim().min(2).max(200).optional(),
  possessionDate: z.string().optional(),
  status: z.enum(['pending', 'recorded', 'taken', 'disputed']).default('taken'),
  certificateNumber: z.string().trim().max(80).optional(),
  documentIds: z.array(z.string().uuid()).optional(),
});

export async function GET(request: NextRequest) {
  try {
    await requireAuth();
    const sp = request.nextUrl.searchParams;
    const projectId = (sp.get('projectId') || '').trim();
    const status = (sp.get('status') || '').trim();
    const search = (sp.get('search') || '').trim();
    const format = (sp.get('format') || '').trim();

    const possessions = await queryPossessions({ projectId, status, search });

    if (format === 'csv') {
      const headers = [
        'Possession Code',
        'Certificate Number',
        'Parcel Code',
        'Survey Number',
        'Original Owner',
        'Project',
        'Authority',
        'Possession Date',
        'Status',
        'Recorded By',
      ];
      const rows = possessions.map((p) => [
        p.code,
        p.certificateNumber || '',
        p.parcelCode,
        p.surveyNumber,
        p.ownerName,
        p.projectName,
        p.authority,
        p.possessionDate,
        p.status,
        p.recordedByName || '',
      ]);
      return buildCsvResponse(
        headers,
        rows,
        `nlams_possession_log_${new Date().toISOString().slice(0, 10)}.csv`
      );
    }

    const pool = getPool();
    const [projectsRes, availableParcelsRes] = await Promise.all([
      pool.query<{
        id: string;
        code: string;
        slug_id: string | null;
        name: string;
        authority_name: string;
      }>(
        `SELECT pr.id, pr.code, pr.slug_id, pr.name, o.name AS authority_name
         FROM projects pr
         INNER JOIN organizations o ON o.id = pr.organization_id
         ORDER BY pr.created_at ASC`
      ),
      pool.query<{
        id: string;
        code: string;
        plot_no: string | null;
        project_id: string;
        project_name: string;
        authority_name: string;
        owner_name: string;
        survey_number: string;
        status: string;
        comp_code: string;
        comp_status: string;
      }>(
        `SELECT pc.id, pc.code, pc.plot_no, pc.project_id, pr.name AS project_name,
                o.name AS authority_name, pc.owner_name, pc.survey_number, pc.status,
                c.code AS comp_code, c.status AS comp_status
         FROM parcels pc
         INNER JOIN projects pr ON pr.id = pc.project_id
         INNER JOIN organizations o ON o.id = pr.organization_id
         INNER JOIN compensations c ON c.parcel_id = pc.id AND c.status = 'disbursed'
         LEFT JOIN possessions po ON po.parcel_id = pc.id
         WHERE po.id IS NULL
         ORDER BY pr.name ASC, pc.plot_no ASC NULLS LAST, pc.code ASC`
      ),
    ]);

    const totalPossessions = possessions.length;
    const takenCount = possessions.filter((p) => p.status === 'taken').length;
    const recordedCount = possessions.filter((p) => p.status === 'recorded').length;

    return NextResponse.json({
      possessions,
      aggregates: { totalPossessions, takenCount, recordedCount },
      projects: projectsRes.rows.map((p) => ({
        id: p.id,
        code: p.code,
        slugId: p.slug_id,
        name: p.name,
        authorityName: p.authority_name,
      })),
      availableParcels: availableParcelsRes.rows.map((p) => ({
        id: p.id,
        code: p.code,
        plotNo: p.plot_no,
        projectId: p.project_id,
        projectName: p.project_name,
        authorityName: p.authority_name,
        ownerName: p.owner_name,
        surveyNumber: p.survey_number,
        status: p.status,
        compCode: p.comp_code,
        compStatus: p.comp_status,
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
      'admin',
    ]);
    const body = await request.json();
    const input = createPossessionSchema.parse(body);
    const meta = getRequestMeta(request);

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const parcelRes = await client.query<{
        id: string;
        code: string;
        project_id: string;
        owner_name: string;
      }>(
        `SELECT id, code, project_id, owner_name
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
        return NextResponse.json(
          { error: 'Selected parcel does not belong to the chosen project.' },
          { status: 400 }
        );
      }

      const compCheck = await client.query<{ status: string }>(
        'SELECT status FROM compensations WHERE parcel_id = $1 LIMIT 1',
        [parcel.id]
      );
      if (!compCheck.rows[0] || compCheck.rows[0].status !== 'disbursed') {
        await client.query('ROLLBACK');
        return NextResponse.json(
          {
            error: `Parcel ${parcel.code} compensation must be disbursed before recording possession.`,
          },
          { status: 400 }
        );
      }

      const dupRes = await client.query<{ id: string }>(
        'SELECT id FROM possessions WHERE parcel_id = $1 LIMIT 1',
        [parcel.id]
      );
      if (dupRes.rows.length > 0) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: `Possession record already exists for parcel ${parcel.code}.` },
          { status: 409 }
        );
      }

      const orgRes = await client.query<{ authority_name: string }>(
        `SELECT o.name AS authority_name
         FROM projects pr
         INNER JOIN organizations o ON o.id = pr.organization_id
         WHERE pr.id = $1
         LIMIT 1`,
        [parcel.project_id]
      );
      const resolvedAuthority =
        input.authority?.trim() || orgRes.rows[0]?.authority_name || 'Implementing Authority';

      const possessionId = crypto.randomUUID();
      const possCode = `POSS-${String(Date.now()).slice(-4)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const certNo =
        input.certificateNumber ||
        `POSS-${parcel.code.replace(/[^A-Za-z0-9]/g, '')}-${new Date().getFullYear()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const possDateIso = input.possessionDate
        ? new Date(input.possessionDate).toISOString()
        : new Date().toISOString();

      await client.query(
        `INSERT INTO possessions (
          id, code, parcel_id, project_id, possession_date,
          authority, status, document_ids, certificate_number, recorded_by
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          possessionId,
          possCode,
          parcel.id,
          parcel.project_id,
          possDateIso,
          resolvedAuthority,
          input.status,
          input.documentIds ?? [],
          certNo,
          auth.user.id,
        ]
      );

      if (input.status === 'taken') {
        await promoteParcelStatus(client, parcel.id, 'possession');
      }

      await client.query(
        `INSERT INTO notifications (target_role, type, title, message, action_url)
         VALUES ('central_ministry', 'success', 'Land Possession Recorded', $1, '/possession')`,
        [
          `Possession ${possCode} (${parcel.code}) handed over to ${input.authority} (${input.status}).`,
        ]
      );

      await writeAuditLog(
        {
          action: 'RECORD_POSSESSION',
          module: 'possession',
          severity: 'info',
          entity: 'Possession',
          entityId: possCode,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Recorded possession ${possCode} (Cert ${certNo}) for ${parcel.code} -> ${input.authority} (${input.status})`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json(
        {
          ok: true,
          id: possessionId,
          code: possCode,
          certificateNumber: certNo,
          status: input.status,
        },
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
