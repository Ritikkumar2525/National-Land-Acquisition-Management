import crypto from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { getPool } from '@/db';
import { normalizeIpAddress } from '@/lib/server/audit';
import type { User, UserRole } from '@/types';
import {
  SESSION_COOKIE_NAME,
  signSessionJwt,
  verifySessionJwt,
  type SessionJwtPayload,
} from './jwt';

export { SESSION_COOKIE_NAME, signSessionJwt, verifySessionJwt, type SessionJwtPayload };
export const OTP_MAX_ATTEMPTS = 5;

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, message: string, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface AuthContext {
  sessionId: string;
  user: User;
}

function getOtpPepper(): string {
  return process.env.OTP_PEPPER || 'nlams_dev_otp_pepper_change_me';
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(email: string, otp: string): string {
  return crypto
    .createHmac('sha256', getOtpPepper())
    .update(`${email.trim().toLowerCase()}:${otp.trim()}`)
    .digest('hex');
}

export function verifyOtpHash(email: string, otp: string, expectedHash: string): boolean {
  const candidate = Buffer.from(hashOtp(email, otp), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function createUserSession(params: {
  userId: string;
  role: UserRole;
  keepLoggedIn: boolean;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{ sessionId: string; expiresAt: Date }> {
  const pool = getPool();
  const sessionId = crypto.randomUUID();
  const nonce = crypto.randomBytes(16).toString('hex');
  const durationMs = params.keepLoggedIn ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + durationMs);

  const token = await signSessionJwt(
    {
      sid: sessionId,
      uid: params.userId,
      role: params.role,
      nonce,
    },
    params.keepLoggedIn
  );
  const tokenHash = hashSessionToken(token);

  await pool.query(
    `INSERT INTO sessions (id, user_id, token_hash, keep_logged_in, ip_address, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, $5::inet, $6, $7)`,
    [
      sessionId,
      params.userId,
      tokenHash,
      params.keepLoggedIn,
      normalizeIpAddress(params.ipAddress),
      params.userAgent ?? null,
      expiresAt,
    ]
  );

  let secureCookie = process.env.NODE_ENV === 'production';
  if (process.env.COOKIE_SECURE === 'true') {
    secureCookie = true;
  } else if (process.env.COOKIE_SECURE === 'false') {
    secureCookie = false;
  } else {
    const reqHeaders = await headers();
    const forwardedProto = reqHeaders.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
    const origin = reqHeaders.get('origin') || reqHeaders.get('referer') || '';
    if (forwardedProto) {
      secureCookie = forwardedProto === 'https';
    } else if (origin.startsWith('http://')) {
      secureCookie = false;
    }
  }

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: secureCookie,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });

  return { sessionId, expiresAt };
}

export async function revokeCurrentSession(): Promise<string | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  let userId: string | null = null;

  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    const pool = getPool();
    const res = await pool.query<{ user_id: string }>(
      `UPDATE sessions
       SET revoked_at = now()
       WHERE token_hash = $1 AND revoked_at IS NULL
       RETURNING user_id`,
      [tokenHash]
    );
    userId = res.rows[0]?.user_id ?? null;
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
  return userId;
}

export async function getCurrentAuth(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const claims = await verifySessionJwt(rawToken);
  if (!claims) return null;

  const tokenHash = hashSessionToken(rawToken);
  const pool = getPool();

  const res = await pool.query<{
    session_id: string;
    user_id: string;
    user_name: string;
    user_email: string;
    user_role: UserRole;
    avatar_url: string | null;
    org_id: string;
    org_name: string;
    org_type: 'ministry' | 'state' | 'district' | 'agency';
    org_state: string | null;
    org_district: string | null;
  }>(
    `SELECT
      s.id AS session_id,
      u.id AS user_id,
      u.name AS user_name,
      u.email AS user_email,
      u.role AS user_role,
      u.avatar_url,
      o.id AS org_id,
      o.name AS org_name,
      o.type AS org_type,
      o.state AS org_state,
      o.district AS org_district
    FROM sessions s
    INNER JOIN users u ON u.id = s.user_id
    INNER JOIN organizations o ON o.id = u.organization_id
    WHERE s.id = $1
      AND s.token_hash = $2
      AND s.revoked_at IS NULL
      AND s.expires_at > now()
      AND u.is_active = TRUE
    LIMIT 1`,
    [claims.sid, tokenHash]
  );

  const row = res.rows[0];
  if (!row) return null;

  return {
    sessionId: row.session_id,
    user: {
      id: row.user_id,
      name: row.user_name,
      email: row.user_email,
      role: row.user_role,
      avatar: row.avatar_url ?? undefined,
      organization: {
        id: row.org_id,
        name: row.org_name,
        type: row.org_type,
        state: row.org_state ?? undefined,
        district: row.org_district ?? undefined,
      },
    },
  };
}

export async function requireAuth(allowedRoles?: UserRole[]): Promise<AuthContext> {
  const auth = await getCurrentAuth();
  if (!auth) {
    throw new ApiError(401, 'Authentication required. Please log in.', 'UNAUTHORIZED');
  }
  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(auth.user.role)) {
    throw new ApiError(403, 'Insufficient permissions for this action.', 'FORBIDDEN');
  }
  return auth;
}

export function getRequestMeta(request: Request): {
  ipAddress: string | null;
  userAgent: string | null;
} {
  const cfIp = request.headers.get('cf-connecting-ip');
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  return {
    ipAddress:
      normalizeIpAddress(cfIp) ??
      normalizeIpAddress(forwarded) ??
      normalizeIpAddress(realIp) ??
      '127.0.0.1',
    userAgent: request.headers.get('user-agent'),
  };
}
