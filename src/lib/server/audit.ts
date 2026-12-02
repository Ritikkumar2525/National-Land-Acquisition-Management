import crypto from 'node:crypto';
import net from 'node:net';
import type { Pool, PoolClient } from 'pg';
import { getPool } from '@/db';

export type AuditModule =
  | 'auth'
  | 'projects'
  | 'proposals'
  | 'gis'
  | 'compensation'
  | 'families'
  | 'rr'
  | 'possession'
  | 'documents'
  | 'ai'
  | 'system';

export type AuditSeverity = 'info' | 'warning' | 'critical';

export interface AuditEntryInput {
  action: string;
  module: AuditModule;
  severity?: AuditSeverity;
  entity: string;
  entityId: string;
  userId?: string | null;
  userName: string;
  userRole: string;
  details: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

export function normalizeIpAddress(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const first = raw.split(',')[0]?.trim();
  if (!first) return null;
  const stripped = first.startsWith('::ffff:') ? first.slice(7) : first;
  return net.isIP(stripped) !== 0 ? stripped : null;
}

export async function writeAuditLog(
  entry: AuditEntryInput,
  executor?: Pool | PoolClient
): Promise<{ id: string; recordHash: string }> {
  const runInsert = async (client: PoolClient) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('nlams_audit_chain'))");

    const prevRes = await client.query<{ record_hash: string }>(
      'SELECT record_hash FROM audit_logs ORDER BY created_at DESC, id DESC LIMIT 1'
    );
    const prevHash = prevRes.rows[0]?.record_hash ?? null;

    const id = crypto.randomUUID();
    const timestamp = new Date().toISOString();
    const metadata = entry.metadata ?? {};
    const ip = normalizeIpAddress(entry.ipAddress);

    const recordHash = crypto
      .createHash('sha256')
      .update(
        `${prevHash ?? 'GENESIS'}|${JSON.stringify({
          id,
          action: entry.action,
          module: entry.module,
          entity: entry.entity,
          entityId: entry.entityId,
          userName: entry.userName,
          details: entry.details,
          timestamp,
        })}`
      )
      .digest('hex');

    await client.query(
      `INSERT INTO audit_logs (
        id, action, module, severity, entity, entity_id,
        user_id, user_name, user_role, details, metadata,
        ip_address, prev_hash, record_hash, created_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::inet,$13,$14,$15)`,
      [
        id,
        entry.action,
        entry.module,
        entry.severity ?? 'info',
        entry.entity,
        entry.entityId,
        entry.userId ?? null,
        entry.userName,
        entry.userRole,
        entry.details,
        JSON.stringify(metadata),
        ip,
        prevHash,
        recordHash,
        timestamp,
      ]
    );

    return { id, recordHash };
  };

  if (executor && 'release' in executor) {
    return runInsert(executor);
  }

  const pool = executor && !('release' in executor) ? executor : getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await runInsert(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
