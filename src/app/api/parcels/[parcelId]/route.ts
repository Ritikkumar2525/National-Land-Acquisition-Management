import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';

const ACQUIRED_STATUSES = new Set(['acquired', 'compensated', 'possession', 'closed']);

const updateParcelSchema = z.object({
  status: z
    .enum(['identified', 'verified', 'notified', 'acquired', 'compensated', 'possession', 'closed', 'disputed'])
    .optional(),
  kycVerified: z.boolean().optional(),
  ownerName: z.string().trim().min(2).max(160).optional(),
  areaAcres: z.coerce.number().positive().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ parcelId: string }> }
) {
  try {
    const auth = await requireAuth([
      'central_ministry',
      'state_government',
      'district_authority',
      'implementing_agency',
      'admin',
    ]);
    const { parcelId } = await context.params;
    const body = await request.json();
    const input = updateParcelSchema.parse(body);
    const meta = getRequestMeta(request);

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const existingRes = await client.query<{
        id: string;
        code: string;
        project_id: string;
        status: string;
        area_acres: string;
      }>(
        `SELECT id, code, project_id, status, area_acres::text
         FROM parcels
         WHERE id::text = $1 OR slug_id = $1 OR code = $1
         LIMIT 1
         FOR UPDATE`,
        [parcelId]
      );
      const existing = existingRes.rows[0];
      if (!existing) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Parcel not found.' }, { status: 404 });
      }

      const updates: string[] = [];
      const values: unknown[] = [];

      if (input.status !== undefined) {
        values.push(input.status);
        updates.push(`status = $${values.length}`);
      }
      if (input.kycVerified !== undefined) {
        values.push(input.kycVerified);
        updates.push(`kyc_verified = $${values.length}`);
      }
      if (input.ownerName !== undefined) {
        values.push(input.ownerName);
        updates.push(`owner_name = $${values.length}`);
      }
      if (input.areaAcres !== undefined) {
        values.push(input.areaAcres);
        updates.push(`area_acres = $${values.length}`);
      }

      if (updates.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'No parcel fields provided to update.' }, { status: 400 });
      }

      values.push(existing.id);
      await client.query(
        `UPDATE parcels SET ${updates.join(', ')} WHERE id = $${values.length}`,
        values
      );

      // Update project acquired area by status transition delta
      if (input.status !== undefined) {
        const wasAcquired = ACQUIRED_STATUSES.has(existing.status);
        const nowAcquired = ACQUIRED_STATUSES.has(input.status);
        const area = input.areaAcres ?? Number(existing.area_acres);

        if (!wasAcquired && nowAcquired) {
          await client.query(
            'UPDATE projects SET acquired_area_acres = acquired_area_acres + $1 WHERE id = $2',
            [area, existing.project_id]
          );
        } else if (wasAcquired && !nowAcquired) {
          await client.query(
            'UPDATE projects SET acquired_area_acres = GREATEST(0, acquired_area_acres - $1) WHERE id = $2',
            [Number(existing.area_acres), existing.project_id]
          );
        }
      }

      await writeAuditLog(
        {
          action: input.status ? 'UPDATE_STATUS' : 'UPDATE_PARCEL',
          module: 'gis',
          severity: input.status === 'disputed' ? 'warning' : 'info',
          entity: 'Parcel',
          entityId: existing.code,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: input.status
            ? `Changed parcel ${existing.code} status from ${existing.status} to ${input.status}`
            : `Updated parcel ${existing.code} metadata`,
          metadata: { changes: input },
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json({
        ok: true,
        id: existing.id,
        status: input.status ?? existing.status,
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
