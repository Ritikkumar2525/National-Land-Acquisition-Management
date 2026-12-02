import 'dotenv/config';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getPool, closeDb } from '../src/db';
import { hashOtp } from '../src/lib/server/auth';
import { verifyAuditHashChain } from '../src/lib/server/audit-queries';

const NEXT_PORT = 3190;
const AI_PORT = 8190;
const BASE_URL = `http://127.0.0.1:${NEXT_PORT}`;
const AI_URL = `http://127.0.0.1:${AI_PORT}`;
const TEST_EMAIL = 'yashyt20201@gmail.com';

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForHttp(url: string, label: string, timeoutMs = 25_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry until ready
    }
    await sleep(300);
  }
  throw new Error(`${label} did not become ready at ${url} within ${timeoutMs}ms`);
}

async function jsonOf(res: Response) {
  const txt = await res.text();
  try {
    return JSON.parse(txt);
  } catch {
    throw new Error(`Non-JSON response (${res.status}): ${txt.slice(0, 240)}`);
  }
}

async function loginAs(email: string): Promise<string> {
  const pool = getPool();
  const testOtp = '654321';
  await pool.query(
    `INSERT INTO auth_otps (email, purpose, otp_hash, expires_at)
     VALUES ($1, 'login', $2, now() + interval '5 minutes')`,
    [email, hashOtp(email, testOtp)]
  );
  const verRes = await fetch(`${BASE_URL}/api/auth/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: testOtp, purpose: 'login' }),
  });
  if (verRes.status !== 200) {
    throw new Error(`OTP verify failed (${email}): ${verRes.status} ${await verRes.text()}`);
  }
  const m = (verRes.headers.get('set-cookie') || '').match(/nlams_session=([^;]+)/);
  if (!m) throw new Error('Missing nlams_session cookie');
  return `nlams_session=${m[1]}`;
}

async function terminateProcess(proc: ChildProcess | null) {
  if (!proc || proc.killed) return;
  proc.kill('SIGTERM');
  await Promise.race([
    new Promise<void>((resolve) => proc.once('exit', () => resolve())),
    sleep(2000),
  ]);
  if (!proc.killed) {
    proc.kill('SIGKILL');
  }
}

async function run() {
  const pool = getPool();
  let nextProc: ChildProcess | null = null;
  let aiProc: ChildProcess | null = null;
  let tempProjectId: string | null = null;
  let uploadedDocId: string | null = null;
  let runId: string | null = null;
  let preAuditTs: string | null = null;

  try {
    const maxAuditRes = await pool.query<{ max_ts: string }>(
      `SELECT COALESCE(MAX(created_at), '1970-01-01T00:00:00Z')::text AS max_ts FROM audit_logs`
    );
    preAuditTs = maxAuditRes.rows[0].max_ts;

    aiProc = spawn(
      path.join(process.cwd(), 'ai-service', '.venv', 'bin', 'uvicorn'),
      ['app.main:app', '--host', '127.0.0.1', '--port', String(AI_PORT)],
      {
        cwd: path.join(process.cwd(), 'ai-service'),
        env: { ...process.env },
        stdio: 'pipe',
      }
    );

    nextProc = spawn(
      'npx',
      ['next', 'start', '-H', '127.0.0.1', '-p', String(NEXT_PORT)],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          AI_SERVICE_URL: AI_URL,
          NEXT_APP_URL: BASE_URL,
        },
        stdio: 'pipe',
      }
    );

    await Promise.all([
      waitForHttp(`${AI_URL}/health`, 'Python AI service'),
      waitForHttp(`${BASE_URL}/api/health`, 'Next.js server'),
    ]);
    console.log(`[OK] Ephemeral Next.js (${NEXT_PORT}) and Python AI service (${AI_PORT}) ready`);

    const cookie = await loginAs(TEST_EMAIL);

    // 1. Create temporary Gurugram corridor project
    const projRes = await fetch(`${BASE_URL}/api/projects`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'E2E Sector 110 Spatial Auto-Sync Test',
        description: 'Automated E2E verification for polygon coordinate extraction and WebGIS corridor sync.',
        state: 'Haryana',
        district: 'Gurugram',
        totalArea: 14.52,
        budget: 185000000,
      }),
    });
    const projJson = await jsonOf(projRes);
    if (projRes.status !== 201 || typeof projJson.project?.id !== 'string') {
      throw new Error(`POST /api/projects failed: ${projRes.status} ${JSON.stringify(projJson)}`);
    }
    const projectId: string = projJson.project.id;
    tempProjectId = projectId;
    console.log(`[OK] Created temporary project ${projJson.project.code} (${projectId})`);

    // 2. Upload polygon coordinate PDF with autoRunAi=true
    const pdfPath = path.join(process.cwd(), 'seed-assets', 'documents', 'Gurugram_Sec110_Corridor_Polygon.pdf');
    const pdfBytes = await fs.readFile(pdfPath);
    const fd = new FormData();
    fd.append('file', new Blob([pdfBytes], { type: 'application/pdf' }), 'Gurugram_Sec110_Corridor_Polygon.pdf');
    fd.append('projectId', projectId);
    fd.append('type', 'land_acquisition_proposal');
    fd.append('category', 'technical');
    fd.append('autoRunAi', 'true');

    const upRes = await fetch(`${BASE_URL}/api/documents`, {
      method: 'POST',
      headers: { Cookie: cookie },
      body: fd,
    });
    const upJson = await jsonOf(upRes);
    if (upRes.status !== 201 || upJson.aiRun?.status !== 'queued' || !upJson.aiRun?.id) {
      throw new Error(`Upload did not auto-queue AI run cleanly: ${upRes.status} ${JSON.stringify(upJson)}`);
    }
    uploadedDocId = upJson.document.id;
    runId = upJson.aiRun.id;
    console.log(`[OK] POST /api/documents auto-queued AI run ${upJson.aiRun.code} (${runId})`);

    // 3. Poll AI run until completion
    let completedRun: any = null;
    for (let attempt = 0; attempt < 60; attempt++) {
      await sleep(500);
      const detailRes = await fetch(`${BASE_URL}/api/ai/runs/${runId}`, {
        headers: { Cookie: cookie },
      });
      const detailJson = await jsonOf(detailRes);
      if (detailJson.run?.status === 'completed') {
        completedRun = detailJson.run;
        break;
      }
      if (detailJson.run?.status === 'failed') {
        throw new Error(`AI run failed: ${detailJson.run.errorMessage}`);
      }
    }
    if (!completedRun) {
      throw new Error('Timed out waiting for auto-triggered AI run completion');
    }

    const extractedVertices = completedRun.extractedFields?.corridor_vertices;
    if (!Array.isArray(extractedVertices) || extractedVertices.length !== 4) {
      throw new Error(`Expected 4 extracted corridor_vertices, got ${JSON.stringify(extractedVertices)}`);
    }
    console.log(
      `[OK] AI run ${completedRun.code} completed (${completedRun.processingTimeMs}ms), extracted 4 polygon corners`
    );

    // 4. Verify GIS Parcels + Corridors API returns corridor & acquired plots with owners
    const gisRes = await fetch(`${BASE_URL}/api/gis/parcels?projectId=${tempProjectId}`, {
      headers: { Cookie: cookie },
    });
    const gisJson = await jsonOf(gisRes);
    if (gisRes.status !== 200 || !Array.isArray(gisJson.features) || gisJson.features.length === 0) {
      throw new Error(`Expected synced GIS parcels, got ${gisRes.status} ${JSON.stringify(gisJson)}`);
    }
    if (!gisJson.corridors?.features || gisJson.corridors.features.length !== 1) {
      throw new Error(`Expected 1 synced corridor feature in /api/gis/parcels, got ${JSON.stringify(gisJson.corridors)}`);
    }
    const nonAcquired = gisJson.features.filter((f: any) => f.properties?.status !== 'acquired');
    if (nonAcquired.length > 0) {
      throw new Error(`Expected all synced parcels status='acquired', found ${nonAcquired[0].properties?.status}`);
    }
    const ownedParcel = gisJson.features.find(
      (f: any) => Array.isArray(f.properties?.ownersJson) && f.properties.ownersJson.length > 0
    );
    if (!ownedParcel) {
      throw new Error('Expected ownersJson populated on synced GIS parcels');
    }
    if (!gisJson.meta?.bounds) {
      throw new Error('Expected non-null meta.bounds on /api/gis/parcels');
    }
    console.log(
      `[OK] GET /api/gis/parcels returned ${gisJson.features.length} acquired parcel(s) and ${gisJson.corridors.features.length} corridor outline (${Number(gisJson.corridors.features[0].properties.corridorAcres).toFixed(4)} ac)`
    );

    // 5. Verify Families API populated automatically from cadastral owners JSON
    const famRes = await fetch(`${BASE_URL}/api/families?projectId=${tempProjectId}`, {
      headers: { Cookie: cookie },
    });
    const famJson = await jsonOf(famRes);
    if (famRes.status !== 200 || !Array.isArray(famJson.families) || famJson.families.length === 0) {
      throw new Error(`Expected auto-synced affected families, got ${famRes.status} ${JSON.stringify(famJson)}`);
    }
    console.log(`[OK] GET /api/families returned ${famJson.families.length} auto-fetched landowner family unit(s)`);

    // 6. Verify project.acquired_area_acres and audit chain before cleanup
    const projDbRes = await pool.query<{ acquired_area_acres: string }>(
      'SELECT acquired_area_acres::text FROM projects WHERE id = $1',
      [tempProjectId]
    );
    const acqArea = Number(projDbRes.rows[0]?.acquired_area_acres ?? 0);
    if (acqArea <= 0) {
      throw new Error(`Expected projects.acquired_area_acres > 0, got ${acqArea}`);
    }

    const auditVerify = await jsonOf(
      await fetch(`${BASE_URL}/api/audit/verify`, { headers: { Cookie: cookie } })
    );
    if (!auditVerify.valid) {
      throw new Error(`Audit hash chain invalid during E2E: ${JSON.stringify(auditVerify)}`);
    }
    console.log(
      `[OK] Project acquired_area_acres=${acqArea.toFixed(4)} ac; audit hash chain valid (${auditVerify.verifiedRecords}/${auditVerify.totalRecords})`
    );
    console.log('ALL SPATIAL CORRIDOR & WEBGIS AUTO-SYNC E2E CHECKS PASSED.');
  } finally {
    await terminateProcess(nextProc);
    await terminateProcess(aiProc);

    if (tempProjectId) {
      await pool.query('DELETE FROM notifications WHERE action_url LIKE $1', [`%${tempProjectId}%`]);
      if (runId) {
        await pool.query('DELETE FROM notifications WHERE action_url = $1', [`/ai-review?runId=${runId}`]);
      }
      await pool.query('DELETE FROM projects WHERE id = $1', [tempProjectId]);

      if ((process.env.STORAGE_DRIVER || 'local') === 'local') {
        const projStorageDir = path.join(
          process.cwd(),
          process.env.LOCAL_STORAGE_DIR || '.nlams-storage',
          'projects',
          tempProjectId
        );
        await fs.rm(projStorageDir, { recursive: true, force: true }).catch(() => undefined);
      }
    }
    if (preAuditTs) {
      await pool.query('DELETE FROM audit_logs WHERE created_at > $1::timestamptz', [preAuditTs]);
    }
    await pool.query('DELETE FROM auth_otps WHERE email = $1', [TEST_EMAIL]);

    const postCleanupAudit = await verifyAuditHashChain();
    if (!postCleanupAudit.valid) {
      console.error('[WARN] Post-cleanup audit chain check failed:', postCleanupAudit);
    } else {
      console.log(
        `[OK] Post-cleanup audit ledger intact (${postCleanupAudit.verifiedRecords}/${postCleanupAudit.totalRecords} records valid)`
      );
    }
    await closeDb();
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
