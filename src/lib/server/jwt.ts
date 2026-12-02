import { SignJWT, jwtVerify } from 'jose';
import type { UserRole } from '@/types';

export const SESSION_COOKIE_NAME = 'nlams_session';

export interface SessionJwtPayload {
  sid: string;
  uid: string;
  role: UserRole;
  nonce: string;
}

function getJwtSecretBytes(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be configured in production.');
    }
    return new TextEncoder().encode('nlams_dev_fallback_secret_change_in_prod');
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionJwt(
  payload: SessionJwtPayload,
  keepLoggedIn: boolean
): Promise<string> {
  const ttl = keepLoggedIn ? '7d' : '24h';
  return new SignJWT({
    sid: payload.sid,
    uid: payload.uid,
    role: payload.role,
    nonce: payload.nonce,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(ttl)
    .sign(getJwtSecretBytes());
}

export async function verifySessionJwt(
  token: string | undefined
): Promise<SessionJwtPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes(), {
      algorithms: ['HS256'],
    });
    if (
      typeof payload.sid !== 'string' ||
      typeof payload.uid !== 'string' ||
      typeof payload.role !== 'string' ||
      typeof payload.nonce !== 'string'
    ) {
      return null;
    }
    return {
      sid: payload.sid,
      uid: payload.uid,
      role: payload.role as UserRole,
      nonce: payload.nonce,
    };
  } catch {
    return null;
  }
}
