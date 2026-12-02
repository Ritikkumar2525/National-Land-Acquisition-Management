import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { handleApiError } from '@/lib/server/http';
import { buildCsvResponse } from '@/lib/server/csv';
import { queryCompensations } from '@/lib/server/feature4-queries';

export async function GET(request: NextRequest) {
  try {
    await requireAuth();
    const sp = request.nextUrl.searchParams;
    const rows = await queryCompensations({
      projectId: (sp.get('projectId') || '').trim(),
      status: (sp.get('status') || '').trim(),
      search: (sp.get('search') || '').trim(),
    });

    const headers = [
      'Code',
      'Parcel Code',
      'Survey Number',
      'Project',
      'Beneficiary',
      'Aadhaar Masked',
      'Bank Name',
      'Account Masked',
      'IFSC',
      'Base Land Value (INR)',
      'Solatium (INR)',
      'Structures Value (INR)',
      'Assessed Amount (INR)',
      'Disbursed Amount (INR)',
      'Status',
      'Payment Method',
      'UTR Number',
      'Assessed At',
      'Disbursed At',
    ];

    const data = rows.map((r) => [
      r.code,
      r.parcelCode,
      r.surveyNumber,
      r.projectName,
      r.ownerName,
      r.ownerAadharMasked || '',
      r.bankName || '',
      r.accountNumberMasked || '',
      r.ifscCode || '',
      r.baseLandValue,
      r.solatiumAmount,
      r.structuresValue,
      r.assessedAmount,
      r.disbursedAmount,
      r.status,
      r.paymentMethod,
      r.utrNumber || '',
      r.assessedAt || '',
      r.disbursedAt || '',
    ]);

    return buildCsvResponse(
      headers,
      data,
      `nlams_compensations_${new Date().toISOString().slice(0, 10)}.csv`
    );
  } catch (err) {
    return handleApiError(err);
  }
}
