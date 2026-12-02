import type { PoolClient } from 'pg';

const ACQUIRED_STATUSES = new Set(['acquired', 'compensated', 'possession', 'closed']);

const STATUS_RANK: Record<string, number> = {
  identified: 1,
  verified: 2,
  notified: 3,
  acquired: 4,
  compensated: 5,
  possession: 6,
  closed: 7,
  disputed: 0,
};

/**
 * Promote a parcel's status (when at a lower lifecycle stage) and atomically adjust
 * the parent project's acquired_area_acres when crossing into acquired stages.
 */
export async function promoteParcelStatus(
  client: PoolClient,
  parcelId: string,
  targetStatus: 'compensated' | 'possession'
): Promise<{ previousStatus: string; nextStatus: string; parcelCode: string }> {
  const res = await client.query<{
    id: string;
    code: string;
    project_id: string;
    status: string;
    area_acres: string;
  }>(
    `SELECT id, code, project_id, status, area_acres::text
     FROM parcels
     WHERE id = $1
     LIMIT 1
     FOR UPDATE`,
    [parcelId]
  );

  const parcel = res.rows[0];
  if (!parcel) {
    throw new Error(`Parcel ${parcelId} not found during status promotion`);
  }

  const currentRank = STATUS_RANK[parcel.status] ?? 0;
  const targetRank = STATUS_RANK[targetStatus] ?? 0;
  if (parcel.status === 'disputed' || currentRank >= targetRank) {
    return {
      previousStatus: parcel.status,
      nextStatus: parcel.status,
      parcelCode: parcel.code,
    };
  }

  await client.query('UPDATE parcels SET status = $1 WHERE id = $2', [targetStatus, parcel.id]);

  const wasAcquired = ACQUIRED_STATUSES.has(parcel.status);
  const nowAcquired = ACQUIRED_STATUSES.has(targetStatus);
  if (!wasAcquired && nowAcquired) {
    await client.query(
      'UPDATE projects SET acquired_area_acres = acquired_area_acres + $1 WHERE id = $2',
      [Number(parcel.area_acres), parcel.project_id]
    );
  }

  return {
    previousStatus: parcel.status,
    nextStatus: targetStatus,
    parcelCode: parcel.code,
  };
}
