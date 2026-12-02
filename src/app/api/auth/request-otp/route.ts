import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { generateOtpCode, getRequestMeta, hashOtp } from '@/lib/server/auth';
import { sendOtpEmail } from '@/lib/server/mailer';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';

const requestOtpSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
  purpose: z.enum(['login', 'google_link']).default('login'),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, purpose } = requestOtpSchema.parse(body);
    const meta = getRequestMeta(request);
    const pool = getPool();

    const userRes = await pool.query<{ id: string; name: string; role: string; is_active: boolean }>(
      'SELECT id, name, role, is_active FROM users WHERE LOWER(email) = $1 LIMIT 1',
      [email]
    );
    const user = userRes.rows[0];

    if (!user) {
      await writeAuditLog({
        action: 'AUTH_OTP_UNKNOWN_EMAIL',
        module: 'auth',
        severity: 'warning',
        entity: 'Auth',
        entityId: email,
        userName: email,
        userRole: 'anonymous',
        details: `OTP requested for unregistered email ${email}`,
        ipAddress: meta.ipAddress,
      });
      return NextResponse.json(
        { error: 'No account found for this email. Please register first.' },
        { status: 404 }
      );
    }

    if (!user.is_active) {
      return NextResponse.json(
        { error: 'This user account has been deactivated.' },
        { status: 403 }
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
         WHERE LOWER(email) = $1 AND purpose = $2 AND consumed_at IS NULL`,
        [email, purpose]
      );
      await client.query(
        `INSERT INTO auth_otps (email, purpose, otp_hash, expires_at)
         VALUES ($1, $2, $3, $4)`,
        [email, purpose, otpHash, expiresAt]
      );
      await writeAuditLog(
        {
          action: 'AUTH_OTP_REQUESTED',
          module: 'auth',
          severity: 'info',
          entity: 'User',
          entityId: user.id,
          userId: user.id,
          userName: user.name,
          userRole: user.role,
          details: `Requested ${purpose} verification OTP`,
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

    const mail = await sendOtpEmail({ email, otp, purpose, expiryMinutes });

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
