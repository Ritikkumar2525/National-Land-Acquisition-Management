import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import {
  OTP_MAX_ATTEMPTS,
  createUserSession,
  getRequestMeta,
  verifyOtpHash,
} from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';
import type { User, UserRole } from '@/types';

const verifyOtpSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code.'),
  purpose: z.enum(['login', 'signup', 'google_link']).optional(),
  keepLoggedIn: z.boolean().default(false),
});

const DEFAULT_ORG_CODE_BY_ROLE: Record<string, string> = {
  central_ministry: 'ORG-MORTH',
  state_government: 'ORG-HMRL',
  district_authority: 'ORG-UDR-COLL',
  implementing_agency: 'ORG-NHAI',
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, otp, purpose, keepLoggedIn } = verifyOtpSchema.parse(body);
    const meta = getRequestMeta(request);
    const pool = getPool();

    const client = await pool.connect();
    let authenticatedUser: User | null = null;
    let isNewSignup = false;

    try {
      await client.query('BEGIN');

      const otpQuery = purpose
        ? `SELECT id, otp_hash, purpose, pending_name, pending_role, attempts
           FROM auth_otps
           WHERE LOWER(email) = $1 AND purpose = $2 AND consumed_at IS NULL AND expires_at > now()
           ORDER BY created_at DESC LIMIT 1 FOR UPDATE`
        : `SELECT id, otp_hash, purpose, pending_name, pending_role, attempts
           FROM auth_otps
           WHERE LOWER(email) = $1 AND consumed_at IS NULL AND expires_at > now()
           ORDER BY created_at DESC LIMIT 1 FOR UPDATE`;

      const otpRes = await client.query<{
        id: string;
        otp_hash: string;
        purpose: string;
        pending_name: string | null;
        pending_role: UserRole | null;
        attempts: number;
      }>(otpQuery, purpose ? [email, purpose] : [email]);

      const otpRow = otpRes.rows[0];
      if (!otpRow) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: 'Verification code expired or not found. Please request a new OTP.' },
          { status: 400 }
        );
      }

      if (otpRow.attempts >= OTP_MAX_ATTEMPTS) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: 'Maximum verification attempts exceeded. Please request a new OTP.' },
          { status: 429 }
        );
      }

      if (!verifyOtpHash(email, otp, otpRow.otp_hash)) {
        await client.query('UPDATE auth_otps SET attempts = attempts + 1 WHERE id = $1', [
          otpRow.id,
        ]);
        await writeAuditLog(
          {
            action: 'AUTH_LOGIN_FAILED',
            module: 'auth',
            severity: 'warning',
            entity: 'Auth',
            entityId: email,
            userName: otpRow.pending_name ?? email,
            userRole: otpRow.pending_role ?? 'unknown',
            details: `Invalid OTP attempt (${otpRow.attempts + 1}/${OTP_MAX_ATTEMPTS})`,
            ipAddress: meta.ipAddress,
          },
          client
        );
        await client.query('COMMIT');
        return NextResponse.json(
          { error: 'Invalid verification code. Please check and try again.' },
          { status: 401 }
        );
      }

      await client.query('UPDATE auth_otps SET consumed_at = now() WHERE id = $1', [otpRow.id]);

      const existingRes = await client.query<{
        id: string;
        name: string;
        email: string;
        role: UserRole;
        avatar_url: string | null;
        is_active: boolean;
        org_id: string;
        org_name: string;
        org_type: 'ministry' | 'state' | 'district' | 'agency';
        org_state: string | null;
        org_district: string | null;
      }>(
        `SELECT u.id, u.name, u.email, u.role, u.avatar_url, u.is_active,
                o.id AS org_id, o.name AS org_name, o.type AS org_type, o.state AS org_state, o.district AS org_district
         FROM users u
         INNER JOIN organizations o ON o.id = u.organization_id
         WHERE LOWER(u.email) = $1
         LIMIT 1`,
        [email]
      );

      let userRow = existingRes.rows[0];

      if (!userRow) {
        if (!otpRow.pending_name) {
          await client.query('ROLLBACK');
          return NextResponse.json(
            { error: 'Account not found. Please register via sign up.' },
            { status: 404 }
          );
        }

        isNewSignup = true;
        const role: UserRole = otpRow.pending_role ?? 'implementing_agency';
        const orgCode = DEFAULT_ORG_CODE_BY_ROLE[role] || 'ORG-NHAI';
        const orgRes = await client.query<{
          id: string;
          name: string;
          type: 'ministry' | 'state' | 'district' | 'agency';
          state: string | null;
          district: string | null;
        }>('SELECT id, name, type, state, district FROM organizations WHERE code = $1 LIMIT 1', [
          orgCode,
        ]);
        const org = orgRes.rows[0];
        if (!org) {
          throw new Error(`Default organization ${orgCode} missing. Run db:seed first.`);
        }

        const newUserId = crypto.randomUUID();
        const userCode = `USR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

        await client.query(
          `INSERT INTO users (id, code, name, email, role, organization_id)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [newUserId, userCode, otpRow.pending_name, email, role, org.id]
        );

        await client.query(
          `INSERT INTO notifications (user_id, type, title, message, action_url)
           VALUES ($1, 'info', 'Welcome to NLAMS Portal', $2, '/dashboard')`,
          [
            newUserId,
            `Your ${role.replace('_', ' ')} account (${org.name}) is now active.`,
          ]
        );

        userRow = {
          id: newUserId,
          name: otpRow.pending_name,
          email,
          role,
          avatar_url: null,
          is_active: true,
          org_id: org.id,
          org_name: org.name,
          org_type: org.type,
          org_state: org.state,
          org_district: org.district,
        };
      } else if (!userRow.is_active) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: 'This user account has been deactivated.' },
          { status: 403 }
        );
      }

      await writeAuditLog(
        {
          action: isNewSignup ? 'AUTH_SIGNUP_SUCCESS' : 'AUTH_LOGIN_SUCCESS',
          module: 'auth',
          severity: 'info',
          entity: 'User',
          entityId: userRow.id,
          userId: userRow.id,
          userName: userRow.name,
          userRole: userRow.role,
          details: isNewSignup
            ? `Completed OTP registration as ${userRow.role}`
            : `Authenticated via ${otpRow.purpose} OTP`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');

      authenticatedUser = {
        id: userRow.id,
        name: userRow.name,
        email: userRow.email,
        role: userRow.role,
        avatar: userRow.avatar_url ?? undefined,
        organization: {
          id: userRow.org_id,
          name: userRow.org_name,
          type: userRow.org_type,
          state: userRow.org_state ?? undefined,
          district: userRow.org_district ?? undefined,
        },
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    await createUserSession({
      userId: authenticatedUser.id,
      role: authenticatedUser.role,
      keepLoggedIn,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return NextResponse.json({
      ok: true,
      user: authenticatedUser,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
