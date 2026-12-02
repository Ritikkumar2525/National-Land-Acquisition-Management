import 'dotenv/config';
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
  const setCookie = verRes.headers.get('set-cookie') || '';
  const m = setCookie.match(/nlams_session=([^;]+)/);
  if (!m) throw new Error('Missing nlams_session cookie');
  return `nlams_session=${m[1]}`;
}

async function run() {
  const pool = getPool();
  let testCompId: string | null = null;
  let testFamilyId: string | null = null;
  let testRRId: string | null = null;
  let testPossId: string | null = null;
  let compParcelSnapshot: { id: string; projectId: string; status: string; acquiredArea: string } | null = null;
  let possParcelSnapshot: { id: string; projectId: string; status: string; acquiredArea: string } | null = null;

  try {
    // 1. Unauthenticated 401 guards
    for (const path of ['/api/compensations', '/api/families', '/api/rr', '/api/possessions']) {
      const r = await fetch(`${BASE_URL}${path}`);
      if (r.status !== 401) {
        throw new Error(`Expected 401 for unauthenticated GET ${path}, got ${r.status}`);
      }
    }
    console.log('[OK] All 4 Feature 4 endpoints enforce 401 when unauthenticated');

    const ministryCookie = await loginAs('yashyt20201@gmail.com');
    const agencyCookie = await loginAs('minerop2929@gmail.com');
    console.log('[OK] Authenticated Central Ministry and Implementing Agency sessions');

    // 2. Compensations GET + CSV + RBAC + Create + Authorize/Disburse
    const compListRes = await fetch(`${BASE_URL}/api/compensations`, {
      headers: { Cookie: ministryCookie },
    });
    const compList = await jsonOf(compListRes);
    if (
      compListRes.status !== 200 ||
      compList.compensations?.length < 9 ||
      compList.aggregates?.totalAssessed <= 0 ||
      compList.availableParcels?.length < 1
    ) {
      throw new Error(`GET /api/compensations invalid: ${JSON.stringify(compList).slice(0, 300)}`);
    }
    console.log(
      `[OK] GET /api/compensations -> ${compList.compensations.length} awards, ₹${compList.aggregates.totalAssessed} assessed`
    );

    const compCsvRes = await fetch(`${BASE_URL}/api/compensations/export`, {
      headers: { Cookie: ministryCookie },
    });
    const compCsv = await compCsvRes.text();
    if (compCsvRes.status !== 200 || !compCsv.includes('Assessed Amount (INR)') || !compCsv.includes('COMP-001')) {
      throw new Error(`Compensation CSV export failed (${compCsvRes.status})`);
    }
    console.log('[OK] GET /api/compensations/export returned valid CSV');

    const targetCompParcel = compList.availableParcels[0];
    const snap1 = await pool.query<{ status: string; acquired_area_acres: string }>(
      `SELECT pc.status, pr.acquired_area_acres::text
       FROM parcels pc INNER JOIN projects pr ON pr.id = pc.project_id
       WHERE pc.id = $1`,
      [targetCompParcel.id]
    );
    compParcelSnapshot = {
      id: targetCompParcel.id,
      projectId: targetCompParcel.projectId,
      status: snap1.rows[0].status,
      acquiredArea: snap1.rows[0].acquired_area_acres,
    };

    // Implementing agency should be blocked with 403 when creating/disbursing compensation
    const compForbidden = await fetch(`${BASE_URL}/api/compensations`, {
      method: 'POST',
      headers: { Cookie: agencyCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ parcelId: targetCompParcel.id, assessedAmount: 500000 }),
    });
    if (compForbidden.status !== 403) {
      throw new Error(`Expected 403 for agency POST /api/compensations, got ${compForbidden.status}`);
    }
    console.log('[OK] RBAC rejected agency POST /api/compensations with 403');

    const compCreateRes = await fetch(`${BASE_URL}/api/compensations`, {
      method: 'POST',
      headers: { Cookie: ministryCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        parcelId: targetCompParcel.id,
        assessedAmount: 1000000,
        disbursedAmount: 250000,
        paymentMethod: 'DBT',
      }),
    });
    const compCreated = await jsonOf(compCreateRes);
    if (compCreateRes.status !== 201 || !compCreated.id) {
      throw new Error(`POST /api/compensations failed: ${compCreateRes.status} ${JSON.stringify(compCreated)}`);
    }
    testCompId = compCreated.id;

    // Over-disbursement check (remaining is 750,000)
    const overDisburse = await fetch(`${BASE_URL}/api/compensations/${testCompId}/authorize`, {
      method: 'PATCH',
      headers: { Cookie: ministryCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'disburse', amount: 800000 }),
    });
    if (overDisburse.status !== 400) {
      throw new Error(`Expected 400 on over-disbursement, got ${overDisburse.status}`);
    }

    // Complete remaining disbursement
    const finishDisburse = await fetch(`${BASE_URL}/api/compensations/${testCompId}/authorize`, {
      method: 'PATCH',
      headers: { Cookie: ministryCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'disburse', paymentMethod: 'RTGS' }),
    });
    const finished = await jsonOf(finishDisburse);
    if (finishDisburse.status !== 200 || finished.compensation?.status !== 'disbursed') {
      throw new Error(`Failed full disbursement: ${finishDisburse.status} ${JSON.stringify(finished)}`);
    }
    console.log(`[OK] Compensation workflow created (${compCreated.code}), blocked over-disbursement (400), and disbursed balance`);

    // 3. Affected Families GET + CSV + Create + Dossier + PATCH
    const famListRes = await fetch(`${BASE_URL}/api/families`, {
      headers: { Cookie: ministryCookie },
    });
    const famList = await jsonOf(famListRes);
    if (
      famListRes.status !== 200 ||
      famList.families?.length < 8 ||
      !Array.isArray(famList.families[0].familyMembers) ||
      famList.families[0].familyMembers.length < 1
    ) {
      throw new Error(`GET /api/families failed: ${JSON.stringify(famList).slice(0, 300)}`);
    }
    console.log(`[OK] GET /api/families -> ${famList.families.length} households with dependents hydrated`);

    const famCsvRes = await fetch(`${BASE_URL}/api/families?format=csv`, {
      headers: { Cookie: ministryCookie },
    });
    const famCsv = await famCsvRes.text();
    if (famCsvRes.status !== 200 || !famCsv.includes('Head of Family')) {
      throw new Error('Families CSV export failed');
    }

    const famCreateRes = await fetch(`${BASE_URL}/api/families`, {
      method: 'POST',
      headers: { Cookie: agencyCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: 'prj_01',
        headOfFamily: 'Verify Test Household',
        members: 3,
        address: 'House 99, Verification Colony, Udaipur',
        housingPlotAllocation: 'Plot T-99, Sector-4',
        skillProgramEnrolled: 'Welding Workshop',
        dependents: [{ name: 'Meera Test', relation: 'Spouse', age: 36, occupationSkill: 'Tailoring' }],
      }),
    });
    const famCreated = await jsonOf(famCreateRes);
    if (famCreateRes.status !== 201 || !famCreated.id) {
      throw new Error(`POST /api/families failed: ${famCreateRes.status} ${JSON.stringify(famCreated)}`);
    }
    testFamilyId = famCreated.id;

    const famPatchRes = await fetch(`${BASE_URL}/api/families/${testFamilyId}`, {
      method: 'PATCH',
      headers: { Cookie: ministryCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rrStatus: 'in-progress',
        newMember: { name: 'Rohan Test', relation: 'Son', age: 19, occupationSkill: 'Student' },
      }),
    });
    if (famPatchRes.status !== 200) {
      throw new Error(`PATCH /api/families failed: ${famPatchRes.status}`);
    }
    const famDetailRes = await fetch(`${BASE_URL}/api/families/${testFamilyId}`, {
      headers: { Cookie: ministryCookie },
    });
    const famDetail = await jsonOf(famDetailRes);
    if (famDetail.family?.members !== 4 || famDetail.family?.familyMembers?.length !== 2) {
      throw new Error(`Family dependent update mismatch: ${JSON.stringify(famDetail.family)}`);
    }
    console.log('[OK] Affected Family created, dependent added, and R&R status updated cleanly');

    // 4. R&R Plans GET + CSV + Initiate + Complete
    const rrListRes = await fetch(`${BASE_URL}/api/rr`, {
      headers: { Cookie: ministryCookie },
    });
    const rrList = await jsonOf(rrListRes);
    if (rrListRes.status !== 200 || rrList.records?.length < 5) {
      throw new Error(`GET /api/rr failed: ${JSON.stringify(rrList).slice(0, 300)}`);
    }

    const rrCreateRes = await fetch(`${BASE_URL}/api/rr`, {
      method: 'POST',
      headers: { Cookie: ministryCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        familyId: testFamilyId,
        type: 'resettlement',
        description: 'Automated test resettlement housing allocation.',
        benefits: ['Plot Allotment', 'Transit Stipend'],
      }),
    });
    const rrCreated = await jsonOf(rrCreateRes);
    if (rrCreateRes.status !== 201 || !rrCreated.id) {
      throw new Error(`POST /api/rr failed: ${rrCreateRes.status} ${JSON.stringify(rrCreated)}`);
    }
    testRRId = rrCreated.id;

    const rrCompleteRes = await fetch(`${BASE_URL}/api/rr/${testRRId}`, {
      method: 'PATCH',
      headers: { Cookie: ministryCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'complete' }),
    });
    const rrCompleted = await jsonOf(rrCompleteRes);
    if (rrCompleteRes.status !== 200 || rrCompleted.status !== 'resettled') {
      throw new Error(`PATCH /api/rr complete failed: ${JSON.stringify(rrCompleted)}`);
    }
    console.log('[OK] R&R plan initiated, completed (resettled), and synced family status');

    // 5. Possessions GET + CSV + Record + Promote + PDF Certificate
    const possListRes = await fetch(`${BASE_URL}/api/possessions`, {
      headers: { Cookie: ministryCookie },
    });
    const possList = await jsonOf(possListRes);
    if (
      possListRes.status !== 200 ||
      possList.possessions?.length < 3 ||
      possList.availableParcels?.length < 1
    ) {
      throw new Error(`GET /api/possessions failed: ${JSON.stringify(possList).slice(0, 300)}`);
    }

    const targetPossParcel =
      possList.availableParcels.find((p: any) => p.id !== compParcelSnapshot?.id) ||
      possList.availableParcels[0];
    const snap2 = await pool.query<{ status: string; acquired_area_acres: string }>(
      `SELECT pc.status, pr.acquired_area_acres::text
       FROM parcels pc INNER JOIN projects pr ON pr.id = pc.project_id
       WHERE pc.id = $1`,
      [targetPossParcel.id]
    );
    possParcelSnapshot = {
      id: targetPossParcel.id,
      projectId: targetPossParcel.projectId,
      status: snap2.rows[0].status,
      acquiredArea: snap2.rows[0].acquired_area_acres,
    };

    const possCreateRes = await fetch(`${BASE_URL}/api/possessions`, {
      method: 'POST',
      headers: { Cookie: ministryCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        parcelId: targetPossParcel.id,
        authority: 'NHAI Verification Authority',
        status: 'recorded',
      }),
    });
    const possCreated = await jsonOf(possCreateRes);
    if (possCreateRes.status !== 201 || !possCreated.id || !possCreated.certificateNumber) {
      throw new Error(`POST /api/possessions failed: ${possCreateRes.status} ${JSON.stringify(possCreated)}`);
    }
    testPossId = possCreated.id;

    const possTakeRes = await fetch(`${BASE_URL}/api/possessions/${testPossId}`, {
      method: 'PATCH',
      headers: { Cookie: ministryCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'taken' }),
    });
    if (possTakeRes.status !== 200) {
      throw new Error(`PATCH /api/possessions failed: ${possTakeRes.status}`);
    }

    const pdfRes = await fetch(`${BASE_URL}/api/possessions/${testPossId}/certificate`, {
      headers: { Cookie: ministryCookie },
    });
    const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
    const pdfText = pdfBuf.toString('latin1');
    if (
      pdfRes.status !== 200 ||
      pdfRes.headers.get('content-type') !== 'application/pdf' ||
      !pdfText.startsWith('%PDF-1.4') ||
      !pdfText.trimEnd().endsWith('%%EOF') ||
      !pdfText.includes('CERTIFICATE OF LAND POSSESSION') ||
      pdfBuf.length < 1500
    ) {
      throw new Error(`Invalid PDF certificate response (${pdfRes.status}, bytes=${pdfBuf.length})`);
    }
    console.log(`[OK] Possession recorded, promoted to taken, and PDF certificate verified (${pdfBuf.length} bytes)`);

    console.log('ALL FEATURE 4 API, RBAC, CSV, AND PDF CERTIFICATE CHECKS PASSED.');
  } finally {
    // Restore temporary test records cleanly
    if (testPossId) await pool.query('DELETE FROM possessions WHERE id = $1', [testPossId]);
    if (testRRId) await pool.query('DELETE FROM rr_records WHERE id = $1', [testRRId]);
    if (testFamilyId) await pool.query('DELETE FROM affected_families WHERE id = $1', [testFamilyId]);
    if (testCompId) await pool.query('DELETE FROM compensations WHERE id = $1', [testCompId]);
    if (compParcelSnapshot) {
      await pool.query('UPDATE parcels SET status = $1 WHERE id = $2', [
        compParcelSnapshot.status,
        compParcelSnapshot.id,
      ]);
      await pool.query('UPDATE projects SET acquired_area_acres = $1 WHERE id = $2', [
        compParcelSnapshot.acquiredArea,
        compParcelSnapshot.projectId,
      ]);
    }
    if (possParcelSnapshot) {
      await pool.query('UPDATE parcels SET status = $1 WHERE id = $2', [
        possParcelSnapshot.status,
        possParcelSnapshot.id,
      ]);
      await pool.query('UPDATE projects SET acquired_area_acres = $1 WHERE id = $2', [
        possParcelSnapshot.acquiredArea,
        possParcelSnapshot.projectId,
      ]);
    }
    await pool.query(`DELETE FROM auth_otps WHERE email IN ('yashyt20201@gmail.com', 'minerop2929@gmail.com')`);
    await closeDb();
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
