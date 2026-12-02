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

async function loginAs(email: string): Promise<{ cookie: string; userId: string }> {
  const pool = getPool();
  const userRes = await pool.query<{ id: string }>(
    'SELECT id::text FROM users WHERE lower(email) = lower($1) LIMIT 1',
    [email]
  );
  const userId = userRes.rows[0]?.id;
  if (!userId) throw new Error(`Seeded user not found: ${email}`);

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
  return { cookie: `nlams_session=${m[1]}`, userId };
}

async function run() {
  const pool = getPool();
  const createdNotifIds: string[] = [];

  try {
    // 1. Unauthenticated 401 checks
    for (const [method, endpoint] of [
      ['GET', '/api/notifications'],
      ['PATCH', '/api/notifications/notif_01/read'],
      ['POST', '/api/notifications/read-all'],
      ['GET', '/api/audit'],
      ['GET', '/api/audit/verify'],
      ['GET', '/api/audit/export'],
    ] as const) {
      const r = await fetch(`${BASE_URL}${endpoint}`, { method });
      if (r.status !== 401) {
        throw new Error(`Expected 401 on ${method} ${endpoint}, got ${r.status}`);
      }
    }
    console.log('[OK] All Feature 7 Notification & Audit endpoints reject unauthenticated requests with 401');

    // 2. Notification workflow using implementing_agency account + ephemeral notifications
    const rajesh = await loginAs('hunterdata7@gmail.com');
    const rajNotif = await jsonOf(
      await fetch(`${BASE_URL}/api/notifications`, { headers: { Cookie: rajesh.cookie } })
    );
    if (
      rajNotif.unreadCount < 1 ||
      typeof rajNotif.openFindingsCount !== 'number' ||
      rajNotif.openFindingsCount < 0 ||
      !rajNotif.notifications?.length
    ) {
      throw new Error(`Expected hydrated notifications & badges for rajesh, got ${JSON.stringify(rajNotif)}`);
    }
    console.log(
      `[OK] GET /api/notifications hydrated ${rajNotif.notifications.length} items (${rajNotif.unreadCount} unread, ${rajNotif.openFindingsCount} open AI findings)`
    );

    const amit = await loginAs('minerop2929@gmail.com');
    for (const label of ['Temp Verification Notice A', 'Temp Verification Notice B']) {
      const ins = await pool.query<{ id: string }>(
        `INSERT INTO notifications (user_id, type, title, message, read, action_url)
         VALUES ($1, 'info', $2, 'Feature 7 automated test notification', FALSE, '/documents')
         RETURNING id::text`,
        [amit.userId, label]
      );
      createdNotifIds.push(ins.rows[0].id);
    }

    const beforeRead = await jsonOf(
      await fetch(`${BASE_URL}/api/notifications?unreadOnly=true`, { headers: { Cookie: amit.cookie } })
    );
    if (!createdNotifIds.every((id) => beforeRead.notifications.some((n: any) => n.id === id))) {
      throw new Error('Created test notifications did not appear in GET /api/notifications?unreadOnly=true');
    }

    const patchRes = await fetch(`${BASE_URL}/api/notifications/${createdNotifIds[0]}/read`, {
      method: 'PATCH',
      headers: { Cookie: amit.cookie },
    });
    const patchJson = await jsonOf(patchRes);
    if (patchRes.status !== 200 || !patchJson.read) {
      throw new Error(`PATCH /read failed: ${patchRes.status} ${JSON.stringify(patchJson)}`);
    }

    const readAllRes = await fetch(`${BASE_URL}/api/notifications/read-all`, {
      method: 'POST',
      headers: { Cookie: amit.cookie },
    });
    const readAllJson = await jsonOf(readAllRes);
    if (readAllRes.status !== 200 || readAllJson.updatedCount < 1) {
      throw new Error(`POST /read-all failed: ${readAllRes.status} ${JSON.stringify(readAllJson)}`);
    }

    const afterRead = await jsonOf(
      await fetch(`${BASE_URL}/api/notifications`, { headers: { Cookie: amit.cookie } })
    );
    if (afterRead.unreadCount !== 0) {
      throw new Error(`Expected 0 unread notifications after read-all, got ${afterRead.unreadCount}`);
    }
    console.log('[OK] PATCH /api/notifications/[id]/read & POST /read-all cleared unread counts cleanly');

    // 3. Audit trail filtering + cryptographic SHA-256 chain verification + exports
    const auditRes = await fetch(`${BASE_URL}/api/audit?module=compensation&limit=50`, {
      headers: { Cookie: rajesh.cookie },
    });
    const auditJson = await jsonOf(auditRes);
    if (auditRes.status !== 200 || !auditJson.logs?.length || !auditJson.logs.every((l: any) => l.module === 'compensation')) {
      throw new Error(`Filtered GET /api/audit failed: ${JSON.stringify(auditJson)}`);
    }
    console.log(`[OK] GET /api/audit?module=compensation returned ${auditJson.logs.length} compensation audit records`);

    const verifyRes = await fetch(`${BASE_URL}/api/audit/verify`, { headers: { Cookie: rajesh.cookie } });
    const verifyJson = await jsonOf(verifyRes);
    if (
      verifyRes.status !== 200 ||
      !verifyJson.valid ||
      verifyJson.verifiedRecords !== verifyJson.totalRecords ||
      !verifyJson.headHash
    ) {
      throw new Error(`Audit hash-chain verification failed: ${JSON.stringify(verifyJson)}`);
    }
    console.log(
      `[OK] GET /api/audit/verify confirmed ${verifyJson.verifiedRecords}/${verifyJson.totalRecords} SHA-256 chained records valid`
    );

    // 4. Immutability guard (405 Method Not Allowed on DELETE /api/audit)
    const delAudit = await fetch(`${BASE_URL}/api/audit`, {
      method: 'DELETE',
      headers: { Cookie: rajesh.cookie },
    });
    if (delAudit.status !== 405) {
      throw new Error(`Expected 405 on DELETE /api/audit, got ${delAudit.status}`);
    }

    // 5. CSV & JSON exports + re-verify chain still valid with new export audit events
    const csvRes = await fetch(`${BASE_URL}/api/audit/export?format=csv`, {
      headers: { Cookie: rajesh.cookie },
    });
    const csvText = await csvRes.text();
    if (
      csvRes.status !== 200 ||
      !csvRes.headers.get('content-type')?.includes('text/csv') ||
      !csvText.includes('"Record Hash"')
    ) {
      throw new Error(`CSV audit export failed (${csvRes.status})`);
    }

    const jsonExpRes = await fetch(`${BASE_URL}/api/audit/export?format=json`, {
      headers: { Cookie: rajesh.cookie },
    });
    const jsonExp = await jsonOf(jsonExpRes);
    if (jsonExpRes.status !== 200 || !Array.isArray(jsonExp.records) || jsonExp.records.length < 6) {
      throw new Error(`JSON audit export failed (${jsonExpRes.status})`);
    }

    const reVerify = await jsonOf(
      await fetch(`${BASE_URL}/api/audit/verify`, { headers: { Cookie: rajesh.cookie } })
    );
    if (!reVerify.valid || reVerify.totalRecords < verifyJson.totalRecords + 2) {
      throw new Error(`Post-export audit hash chain check failed: ${JSON.stringify(reVerify)}`);
    }
    console.log(
      `[OK] CSV & JSON exports succeeded; ledger immutably extended to ${reVerify.totalRecords} verified records`
    );
    console.log('ALL FEATURE 7 NOTIFICATIONS & AUDIT LEDGER CHECKS PASSED.');
  } finally {
    if (createdNotifIds.length > 0) {
      await pool.query('DELETE FROM notifications WHERE id = ANY($1::uuid[])', [createdNotifIds]);
    }
    await pool.query(
      `DELETE FROM auth_otps WHERE email IN ('hunterdata7@gmail.com', 'minerop2929@gmail.com')`
    );
    await closeDb();
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
