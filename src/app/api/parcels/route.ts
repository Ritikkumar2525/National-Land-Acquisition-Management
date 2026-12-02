import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';

const ACQUIRED_STATUSES = new Set(['acquired', 'compensated', 'possession', 'closed']);

const polygonSchema = z.object({
  type: z.literal('Polygon'),
  coordinates: z
    .array(z.array(z.tuple([z.number(), z.number()])).min(4))
    .min(1),
});

const createParcelSchema = z.object({
  projectId: z.string().min(1),
  code: z.string().trim().min(2).max(40).optional(),
  locality: z.string().trim().min(2).max(150),
  surveyNumber: z.string().trim().min(1).max(80),
  landType: z
    .enum(['Agricultural', 'Residential', 'Commercial', 'Industrial', 'Barren', 'Forest'])
    .default('Agricultural'),
  areaAcres: z.coerce.number().positive(),
  status: z
    .enum(['identified', 'verified', 'notified', 'acquired', 'compensated', 'possession', 'closed', 'disputed'])
    .default('identified'),
  ownerName: z.string().trim().min(2).max(160),
  kycVerified: z.boolean().default(false),
  boundaryGeojson: polygonSchema,
});

export async function GET(request: NextRequest) {
  try {
    await requireAuth();
    const sp = request.nextUrl.searchParams;
    const projectId = (sp.get('projectId') || '').trim();
    const status = (sp.get('status') || '').trim();
    const search = (sp.get('search') || '').trim();

    const pool = getPool();
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (projectId && projectId !== 'all') {
      params.push(projectId);
      const idx = params.length;
      conditions.push(`(pr.id::text = $${idx} OR pr.slug_id = $${idx} OR pr.code = $${idx})`);
    }
    if (status && status !== 'all') {
      params.push(status);
      conditions.push(`pc.status = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(pc.code ILIKE $${idx} OR pc.owner_name ILIKE $${idx} OR pc.survey_number ILIKE $${idx} OR pc.locality ILIKE $${idx})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await pool.query<{
      id: string;
      code: string;
      project_id: string;
      project_name: string;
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
      created_at: string;
    }>(
      `SELECT
        pc.id, pc.code, pc.project_id, pr.name AS project_name,
        pc.locality, pc.survey_number, pc.land_type,
        pc.area_acres::text, pc.gis_calculated_acres::text,
        pc.status, pc.owner_name, pc.kyc_verified,
        pc.centroid_lng, pc.centroid_lat, pc.created_at::text
      FROM parcels pc
      INNER JOIN projects pr ON pr.id = pc.project_id
      ${whereClause}
      ORDER BY pc.created_at DESC`,
      params
    );

    return NextResponse.json({
      parcels: res.rows.map((r) => ({
        id: r.id,
        code: r.code,
        identifier: r.code,
        projectId: r.project_id,
        projectName: r.project_name,
        locality: r.locality,
        surveyNumber: r.survey_number,
        landType: r.land_type,
        area: Number(r.area_acres),
        gisCalculatedAcres: r.gis_calculated_acres ? Number(r.gis_calculated_acres) : null,
        status: r.status,
        ownerName: r.owner_name,
        kycVerified: r.kyc_verified,
        coordinates: [r.centroid_lng, r.centroid_lat],
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();
    const body = await request.json();
    const input = createParcelSchema.parse(body);
    const meta = getRequestMeta(request);

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const projRes = await client.query<{ id: string; code: string; name: string }>(
        'SELECT id, code, name FROM projects WHERE id::text = $1 OR slug_id = $1 OR code = $1 LIMIT 1',
        [input.projectId]
      );
      const project = projRes.rows[0];
      if (!project) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
      }

      const id = crypto.randomUUID();
      const code =
        input.code ||
        `PCL-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${String(Date.now()).slice(-3)}`;

      const inserted = await client.query<{
        id: string;
        code: string;
        centroid_lng: number;
        centroid_lat: number;
        gis_calculated_acres: string | null;
      }>(
        `INSERT INTO parcels (
          id, code, project_id, locality, survey_number, land_type,
          area_acres, status, owner_name, kyc_verified, boundary_geojson
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb)
        RETURNING id, code, centroid_lng, centroid_lat, gis_calculated_acres::text`,
        [
          id,
          code,
          project.id,
          input.locality,
          input.surveyNumber,
          input.landType,
          input.areaAcres,
          input.status,
          input.ownerName,
          input.kycVerified,
          JSON.stringify(input.boundaryGeojson),
        ]
      );

      if (ACQUIRED_STATUSES.has(input.status)) {
        await client.query(
          'UPDATE projects SET acquired_area_acres = acquired_area_acres + $1 WHERE id = $2',
          [input.areaAcres, project.id]
        );
      }

      await writeAuditLog(
        {
          action: 'CREATE_PARCEL',
          module: 'gis',
          severity: 'info',
          entity: 'Parcel',
          entityId: code,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Added parcel ${code} (${input.surveyNumber}, ${input.areaAcres} acres) to ${project.name}`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      const row = inserted.rows[0];
      return NextResponse.json(
        {
          ok: true,
          parcel: {
            id: row.id,
            code: row.code,
            coordinates: [row.centroid_lng, row.centroid_lat],
            gisCalculatedAcres: row.gis_calculated_acres ? Number(row.gis_calculated_acres) : null,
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
