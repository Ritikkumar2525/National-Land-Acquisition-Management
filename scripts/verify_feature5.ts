import 'dotenv/config';
import crypto from 'node:crypto';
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

async function run() {
  const pool = getPool();
  let uploadedDocId: string | null = null;
  let uploadedProjectId: string | null = null;

  try {
    // 1. Unauthenticated 401 checks
    for (const p of ['/api/documents', '/api/documents/doc_01', '/api/documents/doc_01/download']) {
      const r = await fetch(`${BASE_URL}${p}`);
      if (r.status !== 401) throw new Error(`Expected 401 on ${p}, got ${r.status}`);
    }
    console.log('[OK] All Document Vault routes reject unauthenticated requests with 401');

    const cookie = await loginAs('yashyt20201@gmail.com');

    // 2. List & filter seeded documents
    const listRes = await fetch(`${BASE_URL}/api/documents`, { headers: { Cookie: cookie } });
    const list = await jsonOf(listRes);
    if (listRes.status !== 200 || list.documents?.length < 5) {
      throw new Error(`Expected >=5 seeded documents, got ${list.documents?.length}`);
    }
    console.log(`[OK] GET /api/documents -> ${list.documents.length} active documents hydrated`);

    // 2b. Verify detail hydration on seeded document with AI run & findings (doc_01)
    const doc1Res = await fetch(`${BASE_URL}/api/documents/doc_01`, { headers: { Cookie: cookie } });
    const doc1 = await jsonOf(doc1Res);
    if (doc1Res.status !== 200 || !doc1.document?.aiRuns?.length || !doc1.document?.findings?.length) {
      throw new Error(`Seeded doc_01 AI findings hydration failed: ${JSON.stringify(doc1)}`);
    }
    console.log(
      `[OK] GET /api/documents/doc_01 hydrated ${doc1.document.aiRuns.length} run, ${doc1.document.findings.length} findings (confidence ${doc1.document.latestRunConfidence}%)`
    );

    // 3. Inline download check on seeded Survey Report PDF
    const dlSeedRes = await fetch(`${BASE_URL}/api/documents/doc_02/download?disposition=inline`, {
      headers: { Cookie: cookie },
    });
    const seedBytes = Buffer.from(await dlSeedRes.arrayBuffer());
    if (
      dlSeedRes.status !== 200 ||
      dlSeedRes.headers.get('content-type') !== 'application/pdf' ||
      dlSeedRes.headers.get('x-content-type-options') !== 'nosniff' ||
      !seedBytes.subarray(0, 5).toString('ascii').startsWith('%PDF-')
    ) {
      throw new Error(`Seeded PDF inline stream failed (${dlSeedRes.status}, len=${seedBytes.length})`);
    }
    console.log(`[OK] GET /api/documents/doc_02/download?disposition=inline streamed PDF (${seedBytes.length} bytes)`);

    // 4. Reject invalid extension (.exe)
    const badFd = new FormData();
    badFd.append('file', new File([Buffer.from('MZ9000')], 'malware.exe', { type: 'application/x-msdownload' }));
    badFd.append('projectId', 'prj_01');
    badFd.append('type', 'other');
    badFd.append('category', 'legal');
    const badRes = await fetch(`${BASE_URL}/api/documents`, {
      method: 'POST',
      headers: { Cookie: cookie },
      body: badFd,
    });
    if (badRes.status !== 400) {
      throw new Error(`Expected 400 on invalid extension upload, got ${badRes.status}`);
    }
    console.log('[OK] Rejected unsafe upload (.exe) with 400');

    // 5. Upload v1 PDF via FormData
    const v1Payload = Buffer.from('%PDF-1.4\n% Test v1 NLAMS document upload\n%%EOF\n', 'utf-8');
    const v1Hash = crypto.createHash('sha256').update(v1Payload).digest('hex');
    const upFd = new FormData();
    upFd.append('file', new File([v1Payload], 'Verify_Vault_Upload.pdf', { type: 'application/pdf' }));
    upFd.append('projectId', 'prj_01');
    upFd.append('parcelId', 'PCL-001');
    upFd.append('type', 'survey_report');
    upFd.append('category', 'technical');

    const upRes = await fetch(`${BASE_URL}/api/documents`, {
      method: 'POST',
      headers: { Cookie: cookie },
      body: upFd,
    });
    const uploaded = await jsonOf(upRes);
    if (upRes.status !== 201 || uploaded.document?.checksumSha256 !== v1Hash) {
      throw new Error(`POST /api/documents failed: ${upRes.status} ${JSON.stringify(uploaded)}`);
    }
    uploadedDocId = uploaded.document.id;
    uploadedProjectId = uploaded.document.projectId;
    console.log(`[OK] POST /api/documents uploaded v1 (${uploaded.document.code}, SHA-256 verified)`);

    // 6. Upload v2 PDF version
    const v2Payload = Buffer.from('%PDF-1.4\n% Test v2 Revised survey addendum\n%%EOF\n', 'utf-8');
    const v2Hash = crypto.createHash('sha256').update(v2Payload).digest('hex');
    const verFd = new FormData();
    verFd.append('file', new File([v2Payload], 'Verify_Vault_Upload_v2.pdf', { type: 'application/pdf' }));
    verFd.append('changesSummary', 'Added revised boundary map');

    const verRes = await fetch(`${BASE_URL}/api/documents/${uploadedDocId}/versions`, {
      method: 'POST',
      headers: { Cookie: cookie },
      body: verFd,
    });
    const verJson = await jsonOf(verRes);
    if (verRes.status !== 201 || verJson.version !== 2 || verJson.checksumSha256 !== v2Hash) {
      throw new Error(`POST /versions failed: ${verRes.status} ${JSON.stringify(verJson)}`);
    }

    // 7. Verify detail hydration & distinct version binary streaming
    const detailRes = await fetch(`${BASE_URL}/api/documents/${uploadedDocId}`, {
      headers: { Cookie: cookie },
    });
    const detail = await jsonOf(detailRes);
    if (detailRes.status !== 200 || detail.document?.versions?.length !== 2) {
      throw new Error(`Document detail failed: ${JSON.stringify(detail)}`);
    }

    const dlV1 = Buffer.from(
      await (await fetch(`${BASE_URL}/api/documents/${uploadedDocId}/download?version=1`, { headers: { Cookie: cookie } })).arrayBuffer()
    );
    const dlV2 = Buffer.from(
      await (await fetch(`${BASE_URL}/api/documents/${uploadedDocId}/download?version=2`, { headers: { Cookie: cookie } })).arrayBuffer()
    );
    if (!dlV1.equals(v1Payload) || !dlV2.equals(v2Payload)) {
      throw new Error('Versioned binary download bytes did not match uploaded payloads');
    }
    console.log('[OK] Uploaded v2 and verified byte-exact downloads for both v1 and v2');

    // 8. Archive document and ensure excluded from default active listing
    const archRes = await fetch(`${BASE_URL}/api/documents/${uploadedDocId}`, {
      method: 'PATCH',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'archived' }),
    });
    if (archRes.status !== 200) throw new Error(`Archive failed: ${archRes.status}`);

    const activeAfter = await jsonOf(await fetch(`${BASE_URL}/api/documents`, { headers: { Cookie: cookie } }));
    if (activeAfter.documents?.some((d: any) => d.id === uploadedDocId)) {
      throw new Error('Archived document should not appear in default active listing');
    }
    console.log('[OK] PATCH /api/documents/[id] archived document cleanly');
    console.log('ALL FEATURE 5 DOCUMENT VAULT CHECKS PASSED.');
  } finally {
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
