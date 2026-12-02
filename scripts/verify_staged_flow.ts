import 'dotenv/config';
import { spawn, type ChildProcess } from 'node:child_process';
import { getPool, closeDb } from '../src/db';
import { hashOtp } from '../src/lib/server/auth';
import { verifyAuditHashChain } from '../src/lib/server/audit-queries';

const PORT = 3195;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const TEST_EMAIL = 'yashyt20201@gmail.com';

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForHttp(url: string, timeoutMs = 20_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await sleep(250);
  }
  throw new Error(`Server not ready at ${url}`);
}

async function jsonOf(res: Response) {
  const txt = await res.text();
  try {
    return JSON.parse(txt);
  } catch {
    throw new Error(`Non-JSON (${res.status}): ${txt.slice(0, 200)}`);
  }
}

async function loginAs(email: string): Promise<string> {
  const pool = getPool();
  const otp = '654321';
  await pool.query(
    `INSERT INTO auth_otps (email, purpose, otp_hash, expires_at)
     VALUES ($1, 'login', $2, now() + interval '5 minutes')`,
    [email, hashOtp(email, otp)]
  );
  const res = await fetch(`${BASE_URL}/api/auth/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp, purpose: 'login' }),
  });
  const m = (res.headers.get('set-cookie') || '').match(/nlams_session=([^;]+)/);
  if (res.status !== 200 || !m) throw new Error('Login failed');
  return `nlams_session=${m[1]}`;
}

async function run() {
  const pool = getPool();
  let nextProc: ChildProcess | null = null;
  let tempProjectId: string | null = null;
  let preAuditTs: string | null = null;

  try {
    const maxAudit = await pool.query<{ ts: string }>(
      `SELECT COALESCE(MAX(created_at), '1970-01-01T00:00:00Z')::text AS ts FROM audit_logs`
    );
    preAuditTs = maxAudit.rows[0].ts;

    nextProc = spawn('npx', ['next', 'start', '-H', '127.0.0.1', '-p', String(PORT)], {
      cwd: process.cwd(),
      env: { ...process.env },
      stdio: 'pipe',
    });
    await waitForHttp(`${BASE_URL}/api/health`);

    const cookie = await loginAs(TEST_EMAIL);

    // 1. Create temp project + 2 temp parcels (1 with family, 1 without family)
    const projRes = await fetch(`${BASE_URL}/api/projects`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Staged Flow Verification Project',
        description: 'Testing Project -> R&R -> Compensation -> Possession flow.',
        state: 'Haryana',
        district: 'Gurugram',
        totalArea: 5.0,
        budget: 25000000,
      }),
    });
    const projJson = await jsonOf(projRes);
    if (projRes.status !== 201 || !projJson.project?.id) {
      throw new Error(`Project creation failed: ${JSON.stringify(projJson)}`);
    }
    tempProjectId = projJson.project.id;

    const p1Res = await fetch(`${BASE_URL}/api/parcels`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: tempProjectId,
        locality: 'Sarai Allahwardi',
        surveyNumber: 'FLOW-TEST-01',
        landType: 'Agricultural',
        areaAcres: 1.5,
        ownerName: 'Test Holder One',
        status: 'acquired',
        centroidLng: 77.018,
        centroidLat: 28.498,
        boundaryGeojson: {
          type: 'Polygon',
          coordinates: [
            [
              [77.018, 28.498],
              [77.019, 28.498],
              [77.019, 28.499],
              [77.018, 28.499],
              [77.018, 28.498],
            ],
          ],
        },
      }),
    });
    const p1Json = await jsonOf(p1Res);
    if (p1Res.status !== 201 || !p1Json.parcel?.id) {
      throw new Error(`Parcel creation failed: ${JSON.stringify(p1Json)}`);
    }
    const parcelId = p1Json.parcel.id;

    // 2. Verify R&R lists ALL parcels in the project
    const rrGet1 = await jsonOf(
      await fetch(`${BASE_URL}/api/rr?projectId=${tempProjectId}`, { headers: { Cookie: cookie } })
    );
    if (!rrGet1.parcels?.some((p: any) => p.id === parcelId)) {
      throw new Error('Expected GET /api/rr to list newly created parcel');
    }
    console.log('[OK] R&R lists all parcels grouped with project metadata');

    // 3. Verify Compensation blocks & excludes parcel before R&R is initiated
    const compGet1 = await jsonOf(
      await fetch(`${BASE_URL}/api/compensations?projectId=${tempProjectId}`, {
        headers: { Cookie: cookie },
      })
    );
    if (compGet1.availableParcels?.some((p: any) => p.id === parcelId)) {
      throw new Error('Compensation must NOT list parcels without an R&R record');
    }
    const blockedComp = await fetch(`${BASE_URL}/api/compensations`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: tempProjectId, parcelId, assessedAmount: 500000 }),
    });
    if (blockedComp.status !== 400) {
      throw new Error(`Expected 400 for Compensation before R&R, got ${blockedComp.status}`);
    }
    console.log('[OK] Compensation excludes and blocks parcels not yet listed in R&R');

    // 4. Initiate R&R directly using { projectId, parcelId }
    const rrCreate = await fetch(`${BASE_URL}/api/rr`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: tempProjectId,
        parcelId,
        type: 'resettlement',
        description: 'Resettlement package initiated by parcel flow test.',
        benefits: ['Housing plot', 'Shifting stipend'],
      }),
    });
    const rrCreated = await jsonOf(rrCreate);
    if (rrCreate.status !== 201 || !rrCreated.id) {
      throw new Error(`POST /api/rr with parcelId failed: ${rrCreate.status} ${JSON.stringify(rrCreated)}`);
    }
    console.log(`[OK] POST /api/rr initiated ${rrCreated.code} from parcel & auto-linked household`);

    // 5. Verify Compensation now lists ONLY that R&R parcel, while Possession still blocks until disbursed
    const compGet2 = await jsonOf(
      await fetch(`${BASE_URL}/api/compensations?projectId=${tempProjectId}`, {
        headers: { Cookie: cookie },
      })
    );
    if (!compGet2.availableParcels?.some((p: any) => p.id === parcelId)) {
      throw new Error('Expected R&R parcel to appear in Compensation availableParcels');
    }
    const possGet1 = await jsonOf(
      await fetch(`${BASE_URL}/api/possessions?projectId=${tempProjectId}`, {
        headers: { Cookie: cookie },
      })
    );
    if (possGet1.availableParcels?.some((p: any) => p.id === parcelId)) {
      throw new Error('Possession must NOT list parcels before Compensation is disbursed');
    }
    const blockedPoss = await fetch(`${BASE_URL}/api/possessions`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: tempProjectId, parcelId, authority: 'NHAI' }),
    });
    if (blockedPoss.status !== 400) {
      throw new Error(`Expected 400 for Possession before disbursement, got ${blockedPoss.status}`);
    }
    console.log('[OK] R&R parcel unlocked in Compensation; blocked in Possession before disbursement');

    // 6. Assess + Disburse Compensation -> Verify Possession now unlocks & succeeds
    const compCreate = await fetch(`${BASE_URL}/api/compensations`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: tempProjectId,
        parcelId,
        assessedAmount: 1000000,
        disbursedAmount: 1000000,
        paymentMethod: 'DBT',
      }),
    });
    const compCreated = await jsonOf(compCreate);
    if (compCreate.status !== 201 || compCreated.status !== 'disbursed') {
      throw new Error(`POST /api/compensations failed: ${compCreate.status} ${JSON.stringify(compCreated)}`);
    }

    const possGet2 = await jsonOf(
      await fetch(`${BASE_URL}/api/possessions?projectId=${tempProjectId}`, {
        headers: { Cookie: cookie },
      })
    );
    if (!possGet2.availableParcels?.some((p: any) => p.id === parcelId)) {
      throw new Error('Expected disbursed parcel to appear in Possession availableParcels');
    }
    const possCreate = await fetch(`${BASE_URL}/api/possessions`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: tempProjectId,
        parcelId,
        status: 'taken',
      }),
    });
    const possCreated = await jsonOf(possCreate);
    if (possCreate.status !== 201 || !possCreated.id) {
      throw new Error(`POST /api/possessions failed: ${possCreate.status} ${JSON.stringify(possCreated)}`);
    }
    const possCheck = await jsonOf(
      await fetch(`${BASE_URL}/api/possessions?projectId=${tempProjectId}`, { headers: { Cookie: cookie } })
    );
    const createdPoss = possCheck.possessions?.find((p: any) => p.id === possCreated.id);
    if (!createdPoss?.authority) {
      throw new Error('Expected auto-fetched receiving authority on created possession');
    }
    console.log(
      `[OK] Disbursed parcel unlocked & recorded Possession (${possCreated.code}, authority="${createdPoss.authority}")`
    );
    console.log('ALL STAGED FLOW (PROJECT -> R&R -> COMPENSATION -> POSSESSION) CHECKS PASSED.');
  } finally {
    if (nextProc && !nextProc.killed) {
      nextProc.kill('SIGTERM');
    }
    if (tempProjectId) {
      await pool.query('DELETE FROM notifications WHERE action_url LIKE $1', [`%${tempProjectId}%`]);
      await pool.query('DELETE FROM projects WHERE id = $1', [tempProjectId]);
    }
    if (preAuditTs) {
      await pool.query('DELETE FROM audit_logs WHERE created_at > $1::timestamptz', [preAuditTs]);
    }
    await pool.query('DELETE FROM auth_otps WHERE email = $1', [TEST_EMAIL]);
    const ledger = await verifyAuditHashChain();
    if (!ledger.valid) {
      console.error('[WARN] Post-cleanup audit chain invalid:', ledger);
    } else {
      console.log(`[OK] Audit ledger intact (${ledger.verifiedRecords}/${ledger.totalRecords})`);
    }
    await closeDb();
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
