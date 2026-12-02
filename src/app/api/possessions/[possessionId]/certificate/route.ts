import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/db';
import { requireAuth } from '@/lib/server/auth';
import { handleApiError } from '@/lib/server/http';
import { generatePossessionCertificatePdf } from '@/lib/server/pdf';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ possessionId: string }> }
) {
  try {
    await requireAuth();
    const { possessionId } = await context.params;
    const disposition =
      request.nextUrl.searchParams.get('disposition') === 'inline' ? 'inline' : 'attachment';

    const pool = getPool();
    const res = await pool.query<{
      code: string;
      certificate_number: string | null;
      possession_date: string;
      status: string;
      authority: string;
      project_name: string;
      project_code: string;
      state: string;
      district: string;
      parcel_code: string;
      survey_number: string;
      locality: string;
      area_acres: string;
      owner_name: string;
      recorded_by_name: string | null;
    }>(
      `SELECT
        po.code, po.certificate_number, po.possession_date::text, po.status, po.authority,
        pr.name AS project_name, pr.code AS project_code, pr.state, pr.district,
        pc.code AS parcel_code, pc.survey_number, pc.locality, pc.area_acres::text, pc.owner_name,
        u.name AS recorded_by_name
       FROM possessions po
       INNER JOIN parcels pc ON pc.id = po.parcel_id
       INNER JOIN projects pr ON pr.id = po.project_id
       LEFT JOIN users u ON u.id = po.recorded_by
       WHERE po.id::text = $1 OR po.slug_id = $1 OR po.code = $1 OR po.certificate_number = $1
       LIMIT 1`,
      [possessionId]
    );

    const row = res.rows[0];
    if (!row) {
      return NextResponse.json({ error: 'Possession certificate record not found.' }, { status: 404 });
    }

    const certNo = row.certificate_number || row.code;
    const pdfBytes = generatePossessionCertificatePdf({
      certificateNumber: certNo,
      possessionCode: row.code,
      possessionDate: row.possession_date,
      status: row.status,
      authority: row.authority,
      projectName: row.project_name,
      projectCode: row.project_code,
      state: row.state,
      district: row.district,
      parcelCode: row.parcel_code,
      surveyNumber: row.survey_number,
      locality: row.locality,
      areaAcres: Number(row.area_acres),
      ownerName: row.owner_name,
      recordedByName: row.recorded_by_name || 'District Collectorate Authority',
    });

    const safeFile = `Certificate_${certNo.replace(/[^A-Za-z0-9._-]/g, '_')}.pdf`;
    return new NextResponse(new Uint8Array(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${disposition}; filename="${safeFile}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
