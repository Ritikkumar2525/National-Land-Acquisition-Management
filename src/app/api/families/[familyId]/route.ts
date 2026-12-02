import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';

const updateFamilySchema = z.object({
  rrStatus: z
    .enum(['identified', 'surveyed', 'plan-prepared', 'in-progress', 'resettled', 'rehabilitated', 'completed'])
    .optional(),
  housingPlotAllocation: z.string().trim().max(200).optional(),
  skillProgramEnrolled: z.string().trim().max(200).optional(),
  address: z.string().trim().min(3).max(400).optional(),
  newMember: z
    .object({
      name: z.string().trim().min(2).max(160),
      relation: z.string().trim().min(2).max(60),
      age: z.coerce.number().int().min(0).max(130),
      occupationSkill: z.string().trim().max(160).optional(),
    })
    .optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ familyId: string }> }
) {
  try {
    await requireAuth();
    const { familyId } = await context.params;
    const pool = getPool();

    const famRes = await pool.query<{
      id: string;
      code: string;
      slug_id: string | null;
      project_id: string;
      project_name: string;
      parcel_id: string | null;
      parcel_code: string | null;
      head_of_family: string;
      members_count: number;
      address: string;
      rr_status: string;
      compensation_status: string;
      housing_plot_allocation: string | null;
      skill_program_enrolled: string | null;
    }>(
      `SELECT f.id, f.code, f.slug_id, f.project_id, pr.name AS project_name,
              f.parcel_id, pc.code AS parcel_code, f.head_of_family, f.members_count,
              f.address, f.rr_status, f.compensation_status,
              f.housing_plot_allocation, f.skill_program_enrolled
       FROM affected_families f
       INNER JOIN projects pr ON pr.id = f.project_id
       LEFT JOIN parcels pc ON pc.id = f.parcel_id
       WHERE f.id::text = $1 OR f.slug_id = $1 OR f.code = $1
       LIMIT 1`,
      [familyId]
    );
    const fam = famRes.rows[0];
    if (!fam) {
      return NextResponse.json({ error: 'Family not found.' }, { status: 404 });
    }

    const [membersRes, rrRes] = await Promise.all([
      pool.query<{ id: string; name: string; relation: string; age: number; occupation_skill: string | null }>(
        'SELECT id, name, relation, age, occupation_skill FROM family_members WHERE family_id = $1 ORDER BY age DESC, name ASC',
        [fam.id]
      ),
      pool.query<{ id: string; code: string; type: string; status: string; description: string; benefits: string[]; start_date: string; completion_date: string | null }>(
        'SELECT id, code, type, status, description, benefits, start_date::text, completion_date::text FROM rr_records WHERE family_id = $1 ORDER BY start_date DESC',
        [fam.id]
      ),
    ]);

    return NextResponse.json({
      family: {
        id: fam.id,
        code: fam.code,
        slugId: fam.slug_id,
        projectId: fam.project_id,
        projectName: fam.project_name,
        parcelId: fam.parcel_id,
        parcelCode: fam.parcel_code,
        headOfFamily: fam.head_of_family,
        members: fam.members_count,
        address: fam.address,
        rrStatus: fam.rr_status,
        compensationStatus: fam.compensation_status,
        housingPlotAllocation: fam.housing_plot_allocation,
        skillProgramEnrolled: fam.skill_program_enrolled,
        familyMembers: membersRes.rows.map((m) => ({
          id: m.id,
          name: m.name,
          relation: m.relation,
          age: m.age,
          occupationSkill: m.occupation_skill,
        })),
        rrRecords: rrRes.rows.map((r) => ({
          id: r.id,
          code: r.code,
          type: r.type,
          status: r.status,
          description: r.description,
          benefits: r.benefits,
          startDate: r.start_date,
          completionDate: r.completion_date,
        })),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ familyId: string }> }
) {
  try {
    const auth = await requireAuth([
      'central_ministry',
      'state_government',
      'district_authority',
      'admin',
    ]);
    const { familyId } = await context.params;
    const body = await request.json();
    const input = updateFamilySchema.parse(body);
    const meta = getRequestMeta(request);

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const famRes = await client.query<{
        id: string;
        code: string;
        head_of_family: string;
        rr_status: string;
        members_count: number;
      }>(
        `SELECT id, code, head_of_family, rr_status, members_count
         FROM affected_families
         WHERE id::text = $1 OR slug_id = $1 OR code = $1
         LIMIT 1
         FOR UPDATE`,
        [familyId]
      );
      const fam = famRes.rows[0];
      if (!fam) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Family not found.' }, { status: 404 });
      }

      const updates: string[] = [];
      const values: unknown[] = [];

      if (input.rrStatus !== undefined) {
        values.push(input.rrStatus);
        updates.push(`rr_status = $${values.length}`);
      }
      if (input.housingPlotAllocation !== undefined) {
        values.push(input.housingPlotAllocation);
        updates.push(`housing_plot_allocation = $${values.length}`);
      }
      if (input.skillProgramEnrolled !== undefined) {
        values.push(input.skillProgramEnrolled);
        updates.push(`skill_program_enrolled = $${values.length}`);
      }
      if (input.address !== undefined) {
        values.push(input.address);
        updates.push(`address = $${values.length}`);
      }
      if (input.newMember) {
        await client.query(
          `INSERT INTO family_members (family_id, name, relation, age, occupation_skill)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            fam.id,
            input.newMember.name,
            input.newMember.relation,
            input.newMember.age,
            input.newMember.occupationSkill || null,
          ]
        );
        values.push(fam.members_count + 1);
        updates.push(`members_count = $${values.length}`);
      }

      if (updates.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'No family updates provided.' }, { status: 400 });
      }

      values.push(fam.id);
      await client.query(
        `UPDATE affected_families SET ${updates.join(', ')} WHERE id = $${values.length}`,
        values
      );

      await writeAuditLog(
        {
          action: input.rrStatus ? 'UPDATE_FAMILY_RR_STATUS' : 'UPDATE_FAMILY_PROFILE',
          module: 'families',
          severity: 'info',
          entity: 'AffectedFamily',
          entityId: fam.code,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Updated ${fam.code} (${fam.head_of_family})${input.rrStatus ? ` R&R status ${fam.rr_status} -> ${input.rrStatus}` : ''}${input.newMember ? `; added dependent ${input.newMember.name}` : ''}`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json({
        ok: true,
        id: fam.id,
        code: fam.code,
        rrStatus: input.rrStatus ?? fam.rr_status,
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
