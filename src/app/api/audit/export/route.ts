import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { queryAuditLogs } from '@/lib/server/audit-queries';
import { buildCsvResponse } from '@/lib/server/csv';
import { handleApiError } from '@/lib/server/http';

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();
    const sp = request.nextUrl.searchParams;
    const format = (sp.get('format') || 'csv').toLowerCase();
    const meta = getRequestMeta(request);

    const { logs } = await queryAuditLogs({
      search: sp.get('search') || undefined,
      module: sp.get('module') || undefined,
      severity: sp.get('severity') || undefined,
      from: sp.get('from') || undefined,
      to: sp.get('to') || undefined,
      limit: 5000,
    });

    await writeAuditLog({
      action: 'EXPORT_AUDIT_LEDGER',
      module: 'system',
      severity: 'info',
      entity: 'AuditLog',
      entityId: `EXPORT-${format.toUpperCase()}`,
      userId: auth.user.id,
      userName: auth.user.name,
      userRole: auth.user.role,
      details: `Exported ${logs.length} audit log records (${format.toUpperCase()})`,
      metadata: { count: logs.length, format },
      ipAddress: meta.ipAddress,
    });

    if (format === 'json') {
      return new NextResponse(
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            exportedBy: { name: auth.user.name, role: auth.user.role },
            totalRecords: logs.length,
            records: logs,
          },
          null,
          2
        ),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Disposition': 'attachment; filename="nlams-audit-ledger.json"',
            'Cache-Control': 'no-store',
          },
        }
      );
    }

    const headers = [
      'Timestamp',
      'ID',
      'Action',
      'Module',
      'Severity',
      'Entity',
      'Entity ID',
      'User',
      'Role',
      'IP Address',
      'Prev Hash',
      'Record Hash',
      'Details',
    ];
    const rows = logs.map((l) => [
      l.timestamp,
      l.slugId || l.id,
      l.action,
      l.module,
      l.severity,
      l.entity,
      l.entityId,
      l.userName,
      l.userRole,
      l.ipAddress,
      l.prevHash || 'GENESIS',
      l.recordHash,
      l.details,
    ]);

    return buildCsvResponse(headers, rows, 'nlams-audit-ledger.csv');
  } catch (err) {
    return handleApiError(err);
  }
}
