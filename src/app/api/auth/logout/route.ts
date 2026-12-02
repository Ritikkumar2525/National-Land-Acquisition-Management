import { NextResponse } from 'next/server';
import { getCurrentAuth, getRequestMeta, revokeCurrentSession } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';

export async function POST(request: Request) {
  try {
    const auth = await getCurrentAuth();
    const meta = getRequestMeta(request);

    await revokeCurrentSession();

    if (auth) {
      await writeAuditLog({
        action: 'AUTH_LOGOUT',
        module: 'auth',
        severity: 'info',
        entity: 'User',
        entityId: auth.user.id,
        userId: auth.user.id,
        userName: auth.user.name,
        userRole: auth.user.role,
        details: 'User logged out and session revoked',
        ipAddress: meta.ipAddress,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
