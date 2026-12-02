import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';
import { promoteParcelStatus } from '@/lib/server/parcel-sync';

const authorizeSchema = z.object({
  action: z.enum(['assess', 'approve', 'disburse', 'dispute']).default('disburse'),
  amount: z.coerce.number().positive().optional(),
  paymentMethod: z.enum(['DBT', 'Cheque', 'RTGS', 'Escrow']).optional(),
  utrNumber: z.string().trim().max(64).optional(),
  bankName: z.string().trim().max(120).optional(),
  accountNumberMasked: z.string().trim().max(40).optional(),
  ifscCode: z.string().trim().max(24).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ compensationId: string }> }
) {
  try {
    const auth = await requireAuth([
      'central_ministry',
      'state_government',
      'district_authority',
      'admin',
    ]);
    const { compensationId } = await context.params;
    const body = await request.json();
    const input = authorizeSchema.parse(body);
    const meta = getRequestMeta(request);

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const existingRes = await client.query<{
        id: string;
        code: string;
        parcel_id: string;
        project_id: string;
        owner_name: string;
        assessed_amount_inr: string;
        disbursed_amount_inr: string;
        status: string;
        payment_method: string;
        utr_number: string | null;
        approved_by: string | null;
        approved_at: string | null;
      }>(
        `SELECT id, code, parcel_id, project_id, owner_name,
                assessed_amount_inr::text, disbursed_amount_inr::text,
                status, payment_method, utr_number, approved_by, approved_at::text
         FROM compensations
         WHERE id::text = $1 OR slug_id = $1 OR code = $1
         LIMIT 1
         FOR UPDATE`,
        [compensationId]
      );

      const comp = existingRes.rows[0];
      if (!comp) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Compensation record not found.' }, { status: 404 });
      }

      const assessed = Number(comp.assessed_amount_inr);
      const currentDisbursed = Number(comp.disbursed_amount_inr);
      const nowIso = new Date().toISOString();

      let nextStatus = comp.status;
      let nextDisbursed = currentDisbursed;
      let nextUtr = comp.utr_number;
      let nextApprovedBy = comp.approved_by;
      let nextApprovedAt = comp.approved_at;
      let nextDisbursedAt: string | null = null;

      if (input.action === 'assess') {
        if (comp.status === 'disbursed') {
          await client.query('ROLLBACK');
          return NextResponse.json({ error: 'Disbursed record cannot return to assessed.' }, { status: 409 });
        }
        nextStatus = 'assessed';
      } else if (input.action === 'approve') {
        if (comp.status === 'disbursed') {
          await client.query('ROLLBACK');
          return NextResponse.json({ error: 'Record is already fully disbursed.' }, { status: 409 });
        }
        nextStatus = 'approved';
        nextApprovedBy = auth.user.id;
        nextApprovedAt = nowIso;
      } else if (input.action === 'disburse') {
        if (comp.status === 'disputed') {
          await client.query('ROLLBACK');
          return NextResponse.json(
            { error: 'Cannot disburse compensation while status is disputed.' },
            { status: 409 }
          );
        }
        const remaining = assessed - currentDisbursed;
        if (remaining <= 0) {
          await client.query('ROLLBACK');
          return NextResponse.json(
            { error: 'Full assessed amount has already been disbursed.' },
            { status: 409 }
          );
        }
        const tranche = input.amount ?? remaining;
        if (tranche > remaining + 0.001) {
          await client.query('ROLLBACK');
          return NextResponse.json(
            { error: `Disbursement exceeds remaining balance (INR ${remaining.toFixed(2)}).` },
            { status: 400 }
          );
        }

        nextDisbursed = Math.min(assessed, Number((currentDisbursed + tranche).toFixed(2)));
        nextUtr =
          input.utrNumber ||
          comp.utr_number ||
          `SBIN${Date.now().toString().slice(-6)}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        nextApprovedBy = comp.approved_by ?? auth.user.id;
        nextApprovedAt = comp.approved_at ?? nowIso;
        nextStatus = nextDisbursed >= assessed ? 'disbursed' : 'approved';
        if (nextStatus === 'disbursed') {
          nextDisbursedAt = nowIso;
        }
      } else if (input.action === 'dispute') {
        nextStatus = 'disputed';
      }

      await client.query(
        `UPDATE compensations
         SET status = $1,
             disbursed_amount_inr = $2,
             payment_method = COALESCE($3, payment_method),
             utr_number = $4,
             bank_name = COALESCE($5, bank_name),
             account_number_masked = COALESCE($6, account_number_masked),
             ifsc_code = COALESCE($7, ifsc_code),
             approved_by = $8,
             approved_at = $9,
             disbursed_at = COALESCE($10, disbursed_at)
         WHERE id = $11`,
        [
          nextStatus,
          nextDisbursed,
          input.paymentMethod ?? null,
          nextUtr,
          input.bankName ?? null,
          input.accountNumberMasked ?? null,
          input.ifscCode ?? null,
          nextApprovedBy,
          nextApprovedAt,
          nextDisbursedAt,
          comp.id,
        ]
      );

      if (nextStatus === 'disbursed') {
        await promoteParcelStatus(client, comp.parcel_id, 'compensated');
      }

      await client.query(
        'UPDATE affected_families SET compensation_status = $1 WHERE parcel_id = $2',
        [nextStatus, comp.parcel_id]
      );

      await client.query(
        `INSERT INTO notifications (target_role, type, title, message, action_url)
         VALUES ('district_authority', $1, $2, $3, '/compensation')`,
        [
          nextStatus === 'disbursed' ? 'success' : 'info',
          `Compensation ${nextStatus === 'disbursed' ? 'Disbursed' : 'Updated'}`,
          `${comp.code} for ${comp.owner_name} -> ${nextStatus}${nextUtr ? ` (UTR ${nextUtr})` : ''}.`,
        ]
      );

      await writeAuditLog(
        {
          action:
            input.action === 'disburse'
              ? 'DISBURSE_COMPENSATION'
              : input.action === 'approve'
                ? 'APPROVE_COMPENSATION'
                : 'UPDATE_COMPENSATION',
          module: 'compensation',
          severity: input.action === 'dispute' ? 'warning' : 'info',
          entity: 'Compensation',
          entityId: comp.code,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `${comp.code} (${comp.owner_name}) transitioned ${comp.status} -> ${nextStatus}; disbursed INR ${nextDisbursed}/${assessed}`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json({
        ok: true,
        compensation: {
          id: comp.id,
          code: comp.code,
          status: nextStatus,
          disbursedAmount: nextDisbursed,
          assessedAmount: assessed,
          utrNumber: nextUtr,
          approvedAt: nextApprovedAt,
          disbursedAt: nextDisbursedAt,
        },
      });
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
