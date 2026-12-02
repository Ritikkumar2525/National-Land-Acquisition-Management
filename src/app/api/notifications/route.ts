import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/db';
import { requireAuth } from '@/lib/server/auth';
import { handleApiError } from '@/lib/server/http';

function formatRelativeTime(createdAt: Date): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - createdAt.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return createdAt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();
    const sp = request.nextUrl.searchParams;
    const unreadOnly = sp.get('unreadOnly') === 'true';
    const typeFilter = (sp.get('type') || '').trim().toLowerCase();
    const limit = Math.min(Math.max(1, Number(sp.get('limit') || '50')), 200);

    const pool = getPool();
    const params: unknown[] = [auth.user.id, auth.user.role];
    const conditions: string[] = [
      `(user_id = $1 OR (user_id IS NULL AND (target_role IS NULL OR target_role = $2 OR $2 = 'admin')))`,
    ];

    if (unreadOnly) {
      conditions.push('read = FALSE');
    }
    if (typeFilter && ['info', 'warning', 'action', 'success'].includes(typeFilter)) {
      params.push(typeFilter);
      conditions.push(`type = $${params.length}`);
    }

    const listParams = [...params, limit];
    const limitIdx = listParams.length;

    const [rowsRes, countsRes] = await Promise.all([
      pool.query<{
        id: string;
        slug_id: string | null;
        type: 'info' | 'warning' | 'action' | 'success';
        title: string;
        message: string;
        read: boolean;
        action_url: string | null;
        target_role: string | null;
        created_at: Date;
      }>(
        `SELECT id::text, slug_id, type, title, message, read, action_url, target_role, created_at
         FROM notifications
         WHERE ${conditions.join(' AND ')}
         ORDER BY created_at DESC, id DESC
         LIMIT $${limitIdx}`,
        listParams
      ),
      pool.query<{ unread_count: string; open_findings_count: string }>(
        `SELECT
          (SELECT COUNT(*)::text FROM notifications
           WHERE (user_id = $1 OR (user_id IS NULL AND (target_role IS NULL OR target_role = $2 OR $2 = 'admin')))
             AND read = FALSE) AS unread_count,
          (SELECT COUNT(*)::text FROM ai_findings WHERE status = 'open') AS open_findings_count`,
        [auth.user.id, auth.user.role]
      ),
    ]);

    const counts = countsRes.rows[0];
    return NextResponse.json({
      notifications: rowsRes.rows.map((n) => ({
        id: n.id,
        slugId: n.slug_id,
        type: n.type,
        title: n.title,
        message: n.message,
        read: n.read,
        actionUrl: n.action_url,
        targetRole: n.target_role,
        createdAt: n.created_at.toISOString(),
        timeAgo: formatRelativeTime(n.created_at),
      })),
      unreadCount: Number(counts?.unread_count ?? 0),
      openFindingsCount: Number(counts?.open_findings_count ?? 0),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
