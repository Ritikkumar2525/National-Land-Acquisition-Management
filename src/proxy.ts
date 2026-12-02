import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionJwt } from '@/lib/server/jwt';

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/projects',
  '/map',
  '/compensation',
  '/families',
  '/rr',
  '/possession',
  '/documents',
  '/ai-review',
  '/audit',
  '/notifications',
];

const AUTH_ROUTES = ['/login', '/signup'];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const claims = await verifySessionJwt(token);

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname === route);

  if (isProtected && !claims) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthRoute && claims) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/projects/:path*',
    '/map/:path*',
    '/compensation/:path*',
    '/families/:path*',
    '/rr/:path*',
    '/possession/:path*',
    '/documents/:path*',
    '/ai-review/:path*',
    '/audit/:path*',
    '/notifications/:path*',
    '/login',
    '/signup',
  ],
};
