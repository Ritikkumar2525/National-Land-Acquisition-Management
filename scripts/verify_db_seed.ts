import 'dotenv/config';
import { getPool, closeDb } from '../src/db';
import { headS3Object } from '../src/lib/server/storage';

async function verify() {
  const pool = getPool();
  const client = await pool.connect();

  try {
    const pgRes = await client.query<{ version: string }>('SELECT version()');
    console.log('PostgreSQL:', pgRes.rows[0].version.split(' ').slice(0, 2).join(' '));

    const expectedMinimums: Array<[string, number]> = [
      ['organizations', 7],
      ['users', 6],
      ['projects', 5],
      ['proposals', 4],
      ['parcels', 36],
      ['compensations', 9],
      ['affected_families', 8],
      ['family_members', 24],
      ['rr_records', 5],
      ['possessions', 3],
      ['documents', 5],
      ['document_versions', 5],
      ['ai_runs', 1],
      ['ai_run_steps', 9],
      ['ai_findings', 3],
      ['notifications', 5],
      ['audit_logs', 6],
    ];

    for (const [table, minRows] of expectedMinimums) {
      const countRes = await client.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM ${table}`
      );
      const count = Number(countRes.rows[0].count);
      if (count < minRows) {
        throw new Error(`Table ${table} expected >= ${minRows} rows, found ${count}`);
      }
      console.log(`  [OK] ${table}: ${count} rows`);
    }

    const spatialRes = await client.query<{
      total: string;
      missing_gis_acres: string;
      missing_centroid: string;
    }>(`
      SELECT
        COUNT(*)::text AS total,
        COUNT(*) FILTER (WHERE gis_calculated_acres IS NULL OR gis_calculated_acres <= 0)::text AS missing_gis_acres,
        COUNT(*) FILTER (WHERE centroid_lng IS NULL OR centroid_lat IS NULL)::text AS missing_centroid
      FROM parcels
    `);
    const spatial = spatialRes.rows[0];
    if (Number(spatial.missing_gis_acres) > 0 || Number(spatial.missing_centroid) > 0) {
      throw new Error(`GIS trigger check failed: ${JSON.stringify(spatial)}`);
    }
    console.log(`  [OK] Geodesic parcel polygons & centroids: ${spatial.total}`);

    const pcl001Res = await client.query<{
      code: string;
      area_acres: string;
      gis_calculated_acres: string;
      centroid_lng: number;
      centroid_lat: number;
    }>(
      `SELECT code, area_acres::text, gis_calculated_acres::text, centroid_lng, centroid_lat FROM parcels WHERE code = 'PCL-001'`
    );
    console.log('  [OK] PCL-001 GIS check:', pcl001Res.rows[0]);

    const docsRes = await client.query<{ code: string; storage_key: string; size_bytes: string }>(
      'SELECT code, storage_key, size_bytes::text FROM documents ORDER BY code'
    );
    for (const doc of docsRes.rows) {
      const exists = await headS3Object(doc.storage_key);
      if (!exists) {
        throw new Error(`Missing stored object for ${doc.code}: ${doc.storage_key}`);
      }
      console.log(`  [OK] Stored object ${doc.code} (${doc.size_bytes} bytes)`);
    }

    console.log('ALL DATABASE, SPATIAL TRIGGER, AND STORAGE SEED CHECKS PASSED.');
  } finally {
    client.release();
    await closeDb();
  }
}

verify().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
