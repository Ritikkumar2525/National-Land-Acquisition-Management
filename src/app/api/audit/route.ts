import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { queryAuditLogs } from '@/lib/server/audit-queries';
import { handleApiError } from '@/lib/server/http';

export async function GET(request: NextRequest) {
  try {
    await requireAuth();
    const sp = request.nextUrl.searchParams;
    const data = await queryAuditLogs({
      search: sp.get('search') || undefined,
      module: sp.get('module') || undefined,
      severity: sp.get('severity') || undefined,
      from: sp.get('from') || undefined,
      to: sp.get('to') || undefined,
      limit: sp.get('limit') ? Number(sp.get('limit')) : undefined,
      offset: sp.get('offset') ? Number(sp.get('offset')) : undefined,
    });

    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
