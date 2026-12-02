import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getPool, closeDb } from '../src/db';
import { hashOtp } from '../src/lib/server/auth';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';

async function jsonOf(res: Response) {
  const txt = await res.text();
  try {
    return JSON.parse(txt);
  } catch {
    throw new Error(`Non-JSON response (${res.status}): ${txt.slice(0, 200)}`);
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

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function run() {
  const pool = getPool();
  let uploadedDocId: string | null = null;
  let uploadedProjectId: string | null = null;
  let createdRunId: string | null = null;
  let createdRunCode: string | null = null;
  let resolvedFindingCode: string | null = null;

  try {
    // 1. Unauthenticated 401 checks
    for (const [method, endpoint] of [
      ['GET', '/api/ai/runs'],
      ['POST', '/api/ai/runs'],
      ['GET', '/api/ai/runs/airun_01'],
      ['POST', '/api/ai/runs/airun_01/approve-all'],
    ] as const) {
      const r = await fetch(`${BASE_URL}${endpoint}`, {
        method,
        headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
        body: method === 'POST' ? JSON.stringify({}) : undefined,
      });
      if (r.status !== 401) {
        throw new Error(`Expected 401 on ${method} ${endpoint}, got ${r.status}`);
      }
    }
    console.log('[OK] All Feature 6 AI routes reject unauthenticated requests with 401');

    // 2. Callback HMAC validation check
    const badCbRes = await fetch(`${BASE_URL}/api/ai/internal/callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Service-Signature': 'deadbeef0000',
      },
      body: JSON.stringify({ runId: 'airun_01', documentId: 'doc_01', projectId: 'prj_01', status: 'completed' }),
    });
    if (badCbRes.status !== 401) {
      throw new Error(`Expected 401 on invalid callback HMAC signature, got ${badCbRes.status}`);
    }
    console.log('[OK] POST /api/ai/internal/callback rejects invalid HMAC signature with 401');

    // 3. Health check confirms live Python FastAPI bridge
    const healthRes = await fetch(`${BASE_URL}/api/health`);
    const health = await jsonOf(healthRes);
    if (healthRes.status !== 200 || health.database !== 'up' || health.aiService !== 'up') {
      throw new Error(
        `Expected /api/health to report db=up & aiService=up, got ${healthRes.status} ${JSON.stringify(health)}`
      );
    }
    console.log(`[OK] GET /api/health reports database=${health.database}, aiService=${health.aiService}`);

    const cookie = await loginAs('yashyt20201@gmail.com');

    // 4. Seeded AI runs hydration
    const listRes = await fetch(`${BASE_URL}/api/ai/runs`, { headers: { Cookie: cookie } });
    const list = await jsonOf(listRes);
    if (listRes.status !== 200 || !Array.isArray(list.runs) || list.runs.length < 1) {
      throw new Error(`Expected seeded AI runs, got ${JSON.stringify(list)}`);
    }
    const latestRes = await fetch(`${BASE_URL}/api/ai/runs/latest`, { headers: { Cookie: cookie } });
    const latest = await jsonOf(latestRes);
    if (latestRes.status !== 200 || !latest.run?.steps?.length) {
      throw new Error(`Expected hydrated latest run, got ${JSON.stringify(latest)}`);
    }
    console.log(`[OK] GET /api/ai/runs (${list.runs.length} runs) and /latest hydrated (${latest.run.code})`);

    // 5. Upload seeded Survey_Report_Bhuwana.pdf as a fresh vault document and trigger live Python LangGraph run
    const pdfPath = path.join(process.cwd(), 'seed-assets', 'documents', 'Survey_Report_Bhuwana.pdf');
    const pdfBytes = await fs.readFile(pdfPath);
    const fd = new FormData();
    fd.append('file', new File([pdfBytes], 'Verify_AI_Survey_Bhuwana.pdf', { type: 'application/pdf' }));
    fd.append('projectId', 'prj_01');
    fd.append('parcelId', 'PCL-001');
    fd.append('type', 'survey_report');
    fd.append('category', 'technical');

    const upRes = await fetch(`${BASE_URL}/api/documents`, {
      method: 'POST',
      headers: { Cookie: cookie },
      body: fd,
    });
    const upJson = await jsonOf(upRes);
    if (upRes.status !== 201 || !upJson.document?.id) {
      throw new Error(`Failed uploading PDF for AI run test: ${upRes.status} ${JSON.stringify(upJson)}`);
    }
    uploadedDocId = upJson.document.id;
    uploadedProjectId = upJson.document.projectId;

    const triggerRes = await fetch(`${BASE_URL}/api/ai/runs`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ documentId: uploadedDocId }),
    });
    const triggered = await jsonOf(triggerRes);
    if (triggerRes.status !== 202 || !triggered.runId) {
      throw new Error(`Expected 202 queued response from POST /api/ai/runs, got ${triggerRes.status} ${JSON.stringify(triggered)}`);
    }
    createdRunId = triggered.runId;
    createdRunCode = triggered.code;
    console.log(`[OK] Dispatched live AI run ${createdRunCode} (${createdRunId}) via Next.js -> Python FastAPI`);

    // 6. Poll GET /api/ai/runs/[runId] until completion
    let completedRun: any = null;
    let lastObserved: string = 'none';
    for (let attempt = 0; attempt < 80; attempt += 1) {
      await sleep(250);
      const pollRes = await fetch(`${BASE_URL}/api/ai/runs/${createdRunId}`, {
        headers: { Cookie: cookie },
      });
      const polled = await jsonOf(pollRes);
      if (pollRes.status !== 200 || !polled.run) {
        throw new Error(`Polling run failed: ${pollRes.status} ${JSON.stringify(polled)}`);
      }
      lastObserved = `status=${polled.run.status}, step=${polled.run.currentStep}, progress=${polled.run.progress}%, err=${polled.run.errorMessage ?? 'none'}`;
      if (polled.run.status === 'failed') {
        throw new Error(`AI run failed: ${polled.run.errorMessage}`);
      }
      if (polled.run.status === 'completed') {
        completedRun = polled.run;
        break;
      }
    }

    if (!completedRun) {
      throw new Error(`Timed out waiting for live Python AI run to reach status=completed (last: ${lastObserved})`);
    }

    if (completedRun.progress !== 100 || completedRun.rulesRun !== 42 || completedRun.steps?.length !== 9) {
      throw new Error(
        `Unexpected completed run telemetry: progress=${completedRun.progress}, rulesRun=${completedRun.rulesRun}, steps=${completedRun.steps?.length}`
      );
    }

    const steps1to8 = completedRun.steps.filter((s: any) => s.order <= 8);
    if (!steps1to8.every((s: any) => s.status === 'completed')) {
      throw new Error(`Expected steps 1..8 completed, got ${JSON.stringify(steps1to8)}`);
    }

    if (!Array.isArray(completedRun.findings) || completedRun.findings.length < 1) {
      throw new Error(`Expected at least 1 finding on Survey_Report_Bhuwana.pdf, got ${completedRun.findings?.length}`);
    }

    // Give callback HTTP call up to 1s to settle if still in flight right as status flipped
    let notifFound = false;
    let auditFound = false;
    for (let i = 0; i < 6; i += 1) {
      const [notifCheck, auditCheck] = await Promise.all([
        pool.query('SELECT id FROM notifications WHERE action_url = $1', [`/ai-review?runId=${createdRunId}`]),
        pool.query(
          `SELECT id FROM audit_logs WHERE action = 'AI_RUN_COMPLETED' AND entity_id = $1`,
          [createdRunId]
        ),
      ]);
      notifFound = (notifCheck.rowCount ?? 0) >= 1;
      auditFound = (auditCheck.rowCount ?? 0) >= 1;
      if (notifFound && auditFound) break;
      await sleep(200);
    }

    if (!notifFound || !auditFound) {
      throw new Error(`Internal HMAC callback side effects missing (notifFound=${notifFound}, auditFound=${auditFound})`);
    }

    console.log(
      `[OK] Live 9-step LangGraph pipeline completed in ${completedRun.processingTimeMs}ms -> ` +
        `class=${completedRun.classification} (${Math.round(completedRun.confidence * 100)}%), ` +
        `${completedRun.findings.length} finding(s), callback notification + audit logged`
    );

    // 7. Single-finding resolution + batch approve-all verification
    const firstOpen = completedRun.findings.find((f: any) => f.status === 'open');
    if (firstOpen) {
      resolvedFindingCode = firstOpen.code;
      const resSingle = await fetch(`${BASE_URL}/api/ai/findings/${firstOpen.id}/resolve`, {
        method: 'POST',
        headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dismiss', note: 'Verified during Feature 6 E2E suite' }),
      });
      const resSingleJson = await jsonOf(resSingle);
      if (resSingle.status !== 200 || resSingleJson.status !== 'dismissed') {
        throw new Error(`Finding resolve failed: ${resSingle.status} ${JSON.stringify(resSingleJson)}`);
      }
      console.log(`[OK] POST /api/ai/findings/${firstOpen.code}/resolve marked first finding dismissed`);
    }

    const batchRes = await fetch(`${BASE_URL}/api/ai/runs/${createdRunId}/approve-all`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    const batchJson = await jsonOf(batchRes);
    if (batchRes.status !== 200 || !batchJson.ok) {
      throw new Error(`POST /approve-all failed: ${batchRes.status} ${JSON.stringify(batchJson)}`);
    }

    const verifiedDetail = await jsonOf(
      await fetch(`${BASE_URL}/api/ai/runs/${createdRunId}`, { headers: { Cookie: cookie } })
    );
    const reviewStep = verifiedDetail.run?.steps?.find((s: any) => s.key === 'review');
    if (
      verifiedDetail.run?.documentAiStatus !== 'verified' ||
      reviewStep?.status !== 'completed' ||
      verifiedDetail.run?.findings?.some((f: any) => f.status === 'open')
    ) {
      throw new Error(
        `Post approve-all verification failed: docAiStatus=${verifiedDetail.run?.documentAiStatus}, reviewStep=${reviewStep?.status}`
      );
    }

    console.log(
      `[OK] POST /api/ai/runs/${createdRunCode}/approve-all resolved ${batchJson.resolvedCount} remaining finding(s), transitioned document ai_status='verified' and review step='completed'`
    );
    console.log('ALL FEATURE 6 LIVE AI AGENT & REVIEW CONSOLE CHECKS PASSED.');
  } finally {
    if (createdRunId) {
      await pool.query('DELETE FROM notifications WHERE action_url = $1', [`/ai-review?runId=${createdRunId}`]);
      await pool.query(
        `DELETE FROM audit_logs WHERE entity_id = ANY($1::text[]) OR metadata->>'runId' = $2`,
        [[createdRunId, createdRunCode || '', uploadedDocId || '', resolvedFindingCode || ''], createdRunId]
      );
    }
    if (uploadedDocId) {
      await pool.query('DELETE FROM documents WHERE id = $1', [uploadedDocId]);
      if (uploadedProjectId && (process.env.STORAGE_DRIVER || 'local') === 'local') {
        const storageDir = path.join(
          process.cwd(),
          process.env.LOCAL_STORAGE_DIR || '.nlams-storage',
          'projects',
          uploadedProjectId,
          'documents',
          uploadedDocId
        );
        await fs.rm(storageDir, { recursive: true, force: true }).catch(() => undefined);
      }
    }
    await pool.query(`DELETE FROM auth_otps WHERE email = 'yashyt20201@gmail.com'`);
    await closeDb();
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
