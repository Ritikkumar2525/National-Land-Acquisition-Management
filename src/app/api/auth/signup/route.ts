import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { generateOtpCode, getRequestMeta, hashOtp } from '@/lib/server/auth';
import { sendOtpEmail } from '@/lib/server/mailer';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
  role: z
    .enum([
      'central_ministry',
      'state_government',
      'district_authority',
      'implementing_agency',
    ])
    .default('implementing_agency'),
  purpose: z.enum(['signup', 'google_link']).default('signup'),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, email, role, purpose } = signupSchema.parse(body);
    const meta = getRequestMeta(request);
    const pool = getPool();

    const existingRes = await pool.query<{ id: string }>(
      'SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1',
      [email]
    );
    if (existingRes.rows[0]) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please log in.' },
        { status: 409 }
      );
    }

    const otp = generateOtpCode();
    const otpHash = hashOtp(email, otp);
    const expiryMinutes = Number(process.env.OTP_EXPIRY_MINUTES || 10);
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE auth_otps
         SET consumed_at = now()
         WHERE LOWER(email) = $1 AND consumed_at IS NULL`,
        [email]
      );
      await client.query(
        `INSERT INTO auth_otps (email, purpose, otp_hash, pending_name, pending_role, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [email, purpose, otpHash, name, role, expiresAt]
      );
      await writeAuditLog(
        {
          action: 'AUTH_SIGNUP_OTP_REQUESTED',
          module: 'auth',
          severity: 'info',
          entity: 'Auth',
          entityId: email,
          userName: name,
          userRole: role,
          details: `Initiated account registration OTP for ${email} (${role})`,
          ipAddress: meta.ipAddress,
        },
        client
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    const mail = await sendOtpEmail({ email, otp, purpose: 'signup', expiryMinutes });

    return NextResponse.json({
      ok: true,
      message: `Verification code sent to ${email}.`,
      deliveryMode: mail.deliveredViaSmtp ? 'smtp' : 'console',
      ...(mail.devOtp ? { devOtp: mail.devOtp } : {}),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
