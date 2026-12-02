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
    throw new Error(`OTP verify failed: ${verRes.status} ${await verRes.text()}`);
  }
  const setCookie = verRes.headers.get('set-cookie') || '';
  const m = setCookie.match(/nlams_session=([^;]+)/);
  if (!m) throw new Error('Missing nlams_session cookie');
  return `nlams_session=${m[1]}`;
}

async function run() {
  const pool = getPool();
  const cookie = await loginAs('yashyt20201@gmail.com');
  console.log('[OK] Logged in as Central Ministry user');

  // 1. Unauthenticated overview check
  const unauthOverview = await fetch(`${BASE_URL}/api/dashboard/overview`);
  if (unauthOverview.status !== 401) {
    throw new Error(`Expected 401 for unauth overview, got ${unauthOverview.status}`);
  }

  // 2. Dashboard overview
  const ovRes = await fetch(`${BASE_URL}/api/dashboard/overview`, {
    headers: { Cookie: cookie },
  });
  const ov = await jsonOf(ovRes);
  if (ovRes.status !== 200 || ov.kpis?.length !== 4 || ov.discrepancies?.length < 1) {
    throw new Error(`Dashboard overview failed: ${ovRes.status} ${JSON.stringify(ov)}`);
  }
  console.log('[OK] GET /api/dashboard/overview -> 4 KPIs,', ov.discrepancies.length, 'open AI discrepancies');

  // 3. Projects list & search
  const prListRes = await fetch(`${BASE_URL}/api/projects?search=NH-48`, {
    headers: { Cookie: cookie },
  });
  const prList = await jsonOf(prListRes);
  if (prListRes.status !== 200 || prList.projects?.length !== 1) {
    throw new Error(`Projects search failed: ${JSON.stringify(prList)}`);
  }
  console.log('[OK] GET /api/projects?search=NH-48 returned:', prList.projects[0].code);

  // 4. Project detail (by slug_id & code)
  const detailRes = await fetch(`${BASE_URL}/api/projects/prj_01`, {
    headers: { Cookie: cookie },
  });
  const detail = await jsonOf(detailRes);
  if (
    detailRes.status !== 200 ||
    detail.parcels?.length !== 32 ||
    detail.compensation?.length < 5 ||
    detail.families?.length < 5
  ) {
    throw new Error(`Project detail failed: parcels=${detail.parcels?.length}`);
  }
  console.log(
    '[OK] GET /api/projects/prj_01 hydrated all 6 tabs:',
    detail.parcels.length,
    'parcels,',
    detail.documents.length,
    'docs,',
    detail.aiFindings.length,
    'findings'
  );

  // 5. Create Project + Initial Proposal + Proposal State Machine
  const createRes = await fetch(`${BASE_URL}/api/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      name: 'Temp Verify Expressway',
      description: 'Verification corridor test project',
      state: 'Haryana',
      district: 'Gurugram',
      totalArea: 100,
      budget: 500000000,
      createInitialProposal: true,
    }),
  });
  const created = await jsonOf(createRes);
  if (createRes.status !== 201 || !created.project?.id || !created.proposal?.id) {
    throw new Error(`Create project failed: ${createRes.status} ${JSON.stringify(created)}`);
  }
  const newProjId = created.project.id as string;
  const newPropId = created.proposal.id as string;
  console.log('[OK] POST /api/projects created project & submitted proposal:', created.project.code);

  for (const nextStatus of ['verified', 'approved']) {
    const trRes = await fetch(`${BASE_URL}/api/proposals/${newPropId}/transition`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ nextStatus }),
    });
    const trBody = await jsonOf(trRes);
    if (trRes.status !== 200 || trBody.status !== nextStatus) {
      throw new Error(`Proposal transition to ${nextStatus} failed: ${JSON.stringify(trBody)}`);
    }
  }
  const projAfterApprove = await jsonOf(
    await fetch(`${BASE_URL}/api/projects/${newProjId}`, { headers: { Cookie: cookie } })
  );
  if (projAfterApprove.project?.status !== 'approved') {
    throw new Error(`Expected project status 'approved', got ${projAfterApprove.project?.status}`);
  }
  console.log('[OK] Proposal workflow transitioned submitted -> verified -> approved');

  // 6. GIS GeoJSON & Parcel Creation + Geodesic Trigger + Area Delta
  const gisAll = await jsonOf(
    await fetch(`${BASE_URL}/api/gis/parcels`, { headers: { Cookie: cookie } })
  );
  const gisMetro = await jsonOf(
    await fetch(`${BASE_URL}/api/gis/parcels?projectId=prj_02`, { headers: { Cookie: cookie } })
  );
  if (gisAll.features?.length < 36 || gisMetro.features?.length !== 4) {
    throw new Error(`GIS parcel counts unexpected: all=${gisAll.features?.length} metro=${gisMetro.features?.length}`);
  }
  console.log('[OK] GET /api/gis/parcels returned', gisAll.features.length, 'all,', gisMetro.features.length, 'metro features');

  const createParcelRes = await fetch(`${BASE_URL}/api/parcels`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      projectId: newProjId,
      locality: 'Sarai Allahwardi',
      surveyNumber: 'SVY-GGN-999',
      landType: 'Agricultural',
      areaAcres: 12.5,
      status: 'identified',
      ownerName: 'Test Haryana Owner',
      boundaryGeojson: {
        type: 'Polygon',
        coordinates: [
          [
            [77.018, 28.501],
            [77.021, 28.501],
            [77.021, 28.503],
            [77.018, 28.503],
            [77.018, 28.501],
          ],
        ],
      },
    }),
  });
  const createdParcel = await jsonOf(createParcelRes);
  if (createParcelRes.status !== 201 || !createdParcel.parcel?.gisCalculatedAcres) {
    throw new Error(`Create parcel failed: ${createParcelRes.status} ${JSON.stringify(createdParcel)}`);
  }
  console.log('[OK] POST /api/parcels computed geodesic acres:', createdParcel.parcel.gisCalculatedAcres);

  const patchParcelRes = await fetch(`${BASE_URL}/api/parcels/${createdParcel.parcel.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ status: 'acquired' }),
  });
  if (patchParcelRes.status !== 200) {
    throw new Error(`Patch parcel failed: ${patchParcelRes.status}`);
  }
  const projAfterAcquire = await jsonOf(
    await fetch(`${BASE_URL}/api/projects/${newProjId}`, { headers: { Cookie: cookie } })
  );
  if (projAfterAcquire.project?.acquiredArea !== 12.5) {
    throw new Error(`Expected project acquiredArea=12.5, got ${projAfterAcquire.project?.acquiredArea}`);
  }
  console.log('[OK] PATCH /api/parcels updated status and synced project acquiredArea (12.5 acres)');

  // 7. Verify Bhunaksha viewport endpoint works cleanly alongside GIS API
  const bhuRes = await fetch(
    `${BASE_URL}/api/bhunaksha/select-portion?bbox=77.012,28.494,77.028,28.508&maxPlots=20`
  );
  const bhuBody = await jsonOf(bhuRes);
  if (bhuRes.status !== 200 || !bhuBody.plotsGeoJson) {
    throw new Error(`Bhunaksha select-portion check failed: ${bhuRes.status}`);
  }
  console.log('[OK] GET /api/bhunaksha/select-portion returned', bhuBody.plotsGeoJson.features?.length ?? 0, 'plots');

  // Cleanup ephemeral verification project (cascades proposals + parcels)
  await pool.query('DELETE FROM projects WHERE id = $1', [newProjId]);
  await pool.query("DELETE FROM notifications WHERE action_url = $1", [`/projects/${newProjId}`]);
  console.log('ALL FEATURE 3 API & WORKFLOW VERIFICATION CHECKS PASSED.');
  await closeDb();
}

run().catch(async (err) => {
  console.error('Feature 3 verification failed:', err);
  await closeDb();
  process.exit(1);
});
