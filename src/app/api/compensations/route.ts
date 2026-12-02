import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';
import { promoteParcelStatus } from '@/lib/server/parcel-sync';
import { queryCompensations } from '@/lib/server/feature4-queries';

const createCompensationSchema = z.object({
  projectId: z.string().min(1).optional(),
  parcelId: z.string().min(1),
  ownerName: z.string().trim().min(2).max(160).optional(),
  ownerAadharMasked: z.string().trim().max(32).optional(),
  bankName: z.string().trim().max(120).optional(),
  accountNumberMasked: z.string().trim().max(40).optional(),
  ifscCode: z.string().trim().max(24).optional(),
  baseLandValue: z.coerce.number().nonnegative().optional(),
  solatiumAmount: z.coerce.number().nonnegative().optional(),
  structuresValue: z.coerce.number().nonnegative().optional(),
  assessedAmount: z.coerce.number().positive(),
  disbursedAmount: z.coerce.number().nonnegative().default(0),
  paymentMethod: z.enum(['DBT', 'Cheque', 'RTGS', 'Escrow']).default('DBT'),
  utrNumber: z.string().trim().max(64).optional(),
  status: z.enum(['pending', 'assessed', 'approved', 'disbursed', 'disputed']).optional(),
});

export async function GET(request: NextRequest) {
  try {
    await requireAuth();
    const sp = request.nextUrl.searchParams;
    const projectId = (sp.get('projectId') || '').trim();
    const status = (sp.get('status') || '').trim();
    const search = (sp.get('search') || '').trim();

    const pool = getPool();
    const [compensations, projectsRes, availableParcelsRes] = await Promise.all([
      queryCompensations({ projectId, status, search }),
      pool.query<{ id: string; code: string; slug_id: string | null; name: string }>(
        'SELECT id, code, slug_id, name FROM projects ORDER BY created_at ASC'
      ),
      pool.query<{
        id: string;
        code: string;
        plot_no: string | null;
        project_id: string;
        project_name: string;
        owner_name: string;
        owner_aadhar_masked: string | null;
        survey_number: string;
        rr_code: string;
        rr_status: string;
        rr_type: string;
      }>(
        `SELECT * FROM (
           SELECT DISTINCT ON (pc.id)
                  pc.id, pc.code, pc.plot_no, pc.project_id, pr.name AS project_name,
                  pc.owner_name, pc.owner_aadhar_masked, pc.survey_number,
                  rr.code AS rr_code, rr.status AS rr_status, rr.type AS rr_type
           FROM parcels pc
           INNER JOIN projects pr ON pr.id = pc.project_id
           INNER JOIN affected_families af ON af.parcel_id = pc.id
           INNER JOIN rr_records rr ON rr.family_id = af.id
           LEFT JOIN compensations c ON c.parcel_id = pc.id
           WHERE c.id IS NULL
           ORDER BY pc.id, rr.created_at DESC
         ) eligible
         ORDER BY project_name ASC, plot_no ASC NULLS LAST, code ASC`
      ),
    ]);

    const totalAssessed = compensations.reduce((sum, c) => sum + c.assessedAmount, 0);
    const totalDisbursed = compensations.reduce((sum, c) => sum + c.disbursedAmount, 0);

    return NextResponse.json({
      compensations,
      aggregates: {
        totalCount: compensations.length,
        totalAssessed,
        totalDisbursed,
        pendingAmount: Math.max(0, totalAssessed - totalDisbursed),
      },
      projects: projectsRes.rows.map((p) => ({
        id: p.id,
        code: p.code,
        slugId: p.slug_id,
        name: p.name,
      })),
      availableParcels: availableParcelsRes.rows.map((p) => ({
        id: p.id,
        code: p.code,
        plotNo: p.plot_no,
        projectId: p.project_id,
        projectName: p.project_name,
        ownerName: p.owner_name,
        ownerAadharMasked: p.owner_aadhar_masked,
        surveyNumber: p.survey_number,
        rrCode: p.rr_code,
        rrStatus: p.rr_status,
        rrType: p.rr_type,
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
    const input = createCompensationSchema.parse(body);
    const meta = getRequestMeta(request);

    if (input.disbursedAmount > input.assessedAmount) {
      return NextResponse.json(
        { error: 'Disbursed amount cannot exceed assessed compensation amount.' },
        { status: 400 }
      );
    }

    const base = input.baseLandValue ?? Math.round(input.assessedAmount * 0.4);
    const solatium = input.solatiumAmount ?? Math.round(input.assessedAmount * 0.4);
    const structures =
      input.structuresValue ?? Math.max(0, input.assessedAmount - base - solatium);

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const parcelRes = await client.query<{
        id: string;
        code: string;
        project_id: string;
        owner_name: string;
        owner_aadhar_masked: string | null;
      }>(
        `SELECT id, code, project_id, owner_name, owner_aadhar_masked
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

      const rrCheck = await client.query<{ id: string }>(
        `SELECT rr.id
         FROM affected_families af
         INNER JOIN rr_records rr ON rr.family_id = af.id
         WHERE af.parcel_id = $1
         LIMIT 1`,
        [parcel.id]
      );
      if (rrCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: `Parcel ${parcel.code} is not listed in R&R yet. Initiate R&R before assessing compensation.` },
          { status: 400 }
        );
      }

      const dupRes = await client.query<{ id: string }>(
        'SELECT id FROM compensations WHERE parcel_id = $1 LIMIT 1',
        [parcel.id]
      );
      if (dupRes.rows.length > 0) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: `Compensation record already exists for parcel ${parcel.code}.` },
          { status: 409 }
        );
      }

      const isFullyDisbursed = input.disbursedAmount >= input.assessedAmount && input.assessedAmount > 0;
      const derivedStatus =
        input.status ??
        (isFullyDisbursed ? 'disbursed' : input.disbursedAmount > 0 ? 'approved' : 'assessed');

      if (derivedStatus === 'disbursed' && input.disbursedAmount < input.assessedAmount) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: 'Full assessed amount must be disbursed to mark status as disbursed.' },
          { status: 400 }
        );
      }

      const compId = crypto.randomUUID();
      const compCode = `COMP-${String(Date.now()).slice(-4)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const nowIso = new Date().toISOString();
      const utr =
        input.disbursedAmount > 0
          ? input.utrNumber || `NLAMS${crypto.randomBytes(4).toString('hex').toUpperCase()}`
          : input.utrNumber || null;

      await client.query(
        `INSERT INTO compensations (
          id, code, parcel_id, project_id, owner_name, owner_aadhar_masked,
          bank_name, account_number_masked, ifsc_code,
          base_land_value_inr, solatium_amount_inr, structures_value_inr,
          assessed_amount_inr, disbursed_amount_inr, status, payment_method, utr_number,
          assessed_at, approved_by, approved_at, disbursed_at
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)`,
        [
          compId,
          compCode,
          parcel.id,
          parcel.project_id,
          input.ownerName || parcel.owner_name,
          input.ownerAadharMasked || parcel.owner_aadhar_masked || 'XXXX-XXXX-0000',
          input.bankName || 'State Bank of India',
          input.accountNumberMasked || '*******0000',
          input.ifscCode || 'SBIN0000001',
          base,
          solatium,
          structures,
          input.assessedAmount,
          input.disbursedAmount,
          derivedStatus,
          input.paymentMethod,
          utr,
          nowIso,
          ['approved', 'disbursed'].includes(derivedStatus) ? auth.user.id : null,
          ['approved', 'disbursed'].includes(derivedStatus) ? nowIso : null,
          derivedStatus === 'disbursed' ? nowIso : null,
        ]
      );

      if (derivedStatus === 'disbursed') {
        await promoteParcelStatus(client, parcel.id, 'compensated');
      }

      await client.query(
        'UPDATE affected_families SET compensation_status = $1 WHERE parcel_id = $2',
        [derivedStatus, parcel.id]
      );

      await writeAuditLog(
        {
          action: 'CREATE_COMPENSATION',
          module: 'compensation',
          severity: 'info',
          entity: 'Compensation',
          entityId: compCode,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Created compensation award ${compCode} for ${parcel.code} (assessed INR ${input.assessedAmount}, disbursed INR ${input.disbursedAmount})`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json(
        { ok: true, id: compId, code: compCode, status: derivedStatus, utrNumber: utr },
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
