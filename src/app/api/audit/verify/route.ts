import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { verifyAuditHashChain } from '@/lib/server/audit-queries';
import { handleApiError } from '@/lib/server/http';

export async function GET() {
  try {
    await requireAuth();
    const verification = await verifyAuditHashChain();
    return NextResponse.json(verification);
  } catch (err) {
    return handleApiError(err);
  }
}
