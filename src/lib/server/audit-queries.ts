import crypto from 'node:crypto';
import { getPool } from '@/db';

export interface AuditQueryFilters {
  search?: string;
  module?: string;
  severity?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export interface AuditLogDto {
  id: string;
  slugId: string | null;
  action: string;
  module: string;
  severity: 'info' | 'warning' | 'critical';
  entity: string;
  entityId: string;
  userId: string | null;
  userName: string;
  userRole: string;
  details: string;
  metadata: Record<string, unknown>;
  ipAddress: string;
  prevHash: string | null;
  recordHash: string;
  timestamp: string;
}

function buildWhereClause(filters: AuditQueryFilters) {
  const conditions: string[] = [];
  const params: unknown[] = [];

  const search = (filters.search || '').trim();
  if (search) {
    params.push(`%${search}%`);
    const idx = params.length;
    conditions.push(
      `(action ILIKE $${idx} OR entity ILIKE $${idx} OR entity_id ILIKE $${idx} OR user_name ILIKE $${idx} OR details ILIKE $${idx})`
    );
  }

  const mod = (filters.module || '').trim().toLowerCase();
  if (mod && mod !== 'all') {
    params.push(mod);
    conditions.push(`module = $${params.length}`);
  }

  const sev = (filters.severity || '').trim().toLowerCase();
  if (sev && sev !== 'all') {
    params.push(sev);
    conditions.push(`severity = $${params.length}`);
  }

  const from = (filters.from || '').trim();
  if (from) {
    params.push(from);
    conditions.push(`created_at >= $${params.length}::timestamptz`);
  }

  const to = (filters.to || '').trim();
  if (to) {
    params.push(to);
    conditions.push(`created_at <= $${params.length}::timestamptz`);
  }

  return {
    whereSql: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

export async function queryAuditLogs(filters: AuditQueryFilters) {
  const pool = getPool();
  const limit = Math.min(Math.max(1, Number(filters.limit) || 150), 5000);
  const offset = Math.max(0, Number(filters.offset) || 0);
  const { whereSql, params } = buildWhereClause(filters);

  const countParams = [...params];
  params.push(limit, offset);
  const limitIdx = params.length - 1;
  const offsetIdx = params.length;

  const [rowsRes, summaryRes] = await Promise.all([
    pool.query<{
      id: string;
      slug_id: string | null;
      action: string;
      module: string;
      severity: 'info' | 'warning' | 'critical';
      entity: string;
      entity_id: string;
      user_id: string | null;
      user_name: string;
      user_role: string;
      details: string;
      metadata: Record<string, unknown>;
      ip_address: string | null;
      prev_hash: string | null;
      record_hash: string;
      created_at: Date;
    }>(
      `SELECT
        id::text, slug_id, action, module, severity, entity, entity_id,
        user_id::text, user_name, user_role, details, metadata,
        host(ip_address) AS ip_address, prev_hash, record_hash, created_at
       FROM audit_logs
       ${whereSql}
       ORDER BY created_at DESC, id DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      params
    ),
    pool.query<{
      total: string;
      critical_count: string;
      warning_count: string;
      info_count: string;
    }>(
      `SELECT
        COUNT(*)::text AS total,
        COUNT(*) FILTER (WHERE severity = 'critical')::text AS critical_count,
        COUNT(*) FILTER (WHERE severity = 'warning')::text AS warning_count,
        COUNT(*) FILTER (WHERE severity = 'info')::text AS info_count
       FROM audit_logs
       ${whereSql}`,
      countParams
    ),
  ]);

  const logs: AuditLogDto[] = rowsRes.rows.map((r) => ({
    id: r.id,
    slugId: r.slug_id,
    action: r.action,
    module: r.module,
    severity: r.severity,
    entity: r.entity,
    entityId: r.entity_id,
    userId: r.user_id,
    userName: r.user_name,
    userRole: r.user_role,
    details: r.details,
    metadata: r.metadata ?? {},
    ipAddress: r.ip_address || '127.0.0.1',
    prevHash: r.prev_hash,
    recordHash: r.record_hash,
    timestamp: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  }));

  const s = summaryRes.rows[0];
  return {
    logs,
    total: Number(s?.total ?? logs.length),
    summary: {
      totalCount: Number(s?.total ?? 0),
      criticalCount: Number(s?.critical_count ?? 0),
      warningCount: Number(s?.warning_count ?? 0),
      infoCount: Number(s?.info_count ?? 0),
    },
  };
}

export async function verifyAuditHashChain() {
  const pool = getPool();
  const res = await pool.query<{
    id: string;
    slug_id: string | null;
    action: string;
    module: string;
    entity: string;
    entity_id: string;
    user_name: string;
    details: string;
    prev_hash: string | null;
    record_hash: string;
    created_at: Date;
  }>(
    `SELECT id::text, slug_id, action, module, entity, entity_id,
            user_name, details, prev_hash, record_hash, created_at
     FROM audit_logs
     ORDER BY created_at ASC, id ASC`
  );

  const issues: Array<{ id: string; reason: string }> = [];
  let verifiedRecords = 0;

  for (let i = 0; i < res.rows.length; i += 1) {
    const row = res.rows[i];
    const expectedPrev = i === 0 ? null : res.rows[i - 1].record_hash;
    const prevLinkValid = row.prev_hash === expectedPrev;

    const iso = row.created_at.toISOString();
    const noMs = iso.replace('.000Z', 'Z');
    const prefix = row.prev_hash ?? 'GENESIS';

    const liveHash = crypto
      .createHash('sha256')
      .update(
        `${prefix}|${JSON.stringify({
          id: row.id,
          action: row.action,
          module: row.module,
          entity: row.entity,
          entityId: row.entity_id,
          userName: row.user_name,
          details: row.details,
          timestamp: iso,
        })}`
      )
      .digest('hex');

    const seedHash = crypto
      .createHash('sha256')
      .update(
        `${prefix}|${JSON.stringify({
          id: row.id,
          action: row.action,
          entity: row.entity,
          entityId: row.entity_id,
          userName: row.user_name,
          details: row.details,
          ts: noMs,
        })}`
      )
      .digest('hex');

    const digestValid = row.record_hash === liveHash || row.record_hash === seedHash;

    if (prevLinkValid && digestValid) {
      verifiedRecords += 1;
    } else {
      issues.push({
        id: row.slug_id || row.id,
        reason: !prevLinkValid ? 'Broken prev_hash chain linkage' : 'SHA-256 content digest mismatch',
      });
    }
  }

  return {
    valid: issues.length === 0,
    totalRecords: res.rows.length,
    verifiedRecords,
    headHash: res.rows.length > 0 ? res.rows[res.rows.length - 1].record_hash : null,
    firstBrokenId: issues[0]?.id ?? null,
    issues: issues.slice(0, 20),
    checkedAt: new Date().toISOString(),
  };
}
