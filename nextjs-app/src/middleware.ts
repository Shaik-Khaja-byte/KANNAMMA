// ═════════════════════════════════════════════════════════════════════
// KANNAMMA — Next.js Route Protection & Role-Based Access Control
// ═════════════════════════════════════════════════════════════════════

import { NextRequest, NextResponse } from 'next/server';
import { verifySignedCookieValue, UserRole } from '@/lib/sessionToken';

const SESSION_COOKIE_NAME = 'kannamma_session';

// Map each role to their primary landing dashboard
const ROLE_DASHBOARDS: Record<UserRole, string> = {
  admin: '/admin/dashboard',
  asha: '/asha/dashboard',
  doctor: '/doctor/dashboard',
  anc: '/anc/dashboard',
};

/**
 * Validates a safe internal redirect path, blocking external open-redirect vectors.
 */
function sanitizeRedirectUrl(urlStr: string | null | undefined): string | null {
  if (!urlStr) return null;
  const trimmed = urlStr.trim();
  // Must start with a single slash and not double slashes or protocol
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('://')) {
    return trimmed;
  }
  return null;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Extract and verify session cookie
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySignedCookieValue(sessionCookie);

  // ── 1. LOGIN PAGE HANDLING ─────────────────────────────────
  if (pathname === '/login') {
    if (session) {
      if (session.mustChangePassword) {
        return NextResponse.redirect(new URL('/change-password', request.url));
      }
      const target = sanitizeRedirectUrl(request.nextUrl.searchParams.get('redirect')) ||
        ROLE_DASHBOARDS[session.role] || '/';
      return NextResponse.redirect(new URL(target, request.url));
    }
    return NextResponse.next();
  }

  // ── 2. PASSWORD CHANGE PAGE HANDLING ───────────────────────
  if (pathname === '/change-password') {
    if (!session) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    return NextResponse.next();
  }

  // ── 3. MANDATORY FIRST-LOGIN PASSWORD CHANGE GUARD ──────────
  if (session && session.mustChangePassword) {
    if (
      pathname.startsWith('/admin') ||
      pathname.startsWith('/doctor') ||
      pathname.startsWith('/asha')
    ) {
      return NextResponse.redirect(new URL('/change-password', request.url));
    }
  }

  // ── 4. ADMINISTRATOR WORKSPACE PROTECTION ───────────────────
  if (pathname.startsWith('/admin')) {
    if (!session) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (session.role !== 'admin') {
      // Prevent cross-role access: redirect to their own dashboard
      const target = ROLE_DASHBOARDS[session.role] || '/login';
      return NextResponse.redirect(new URL(target, request.url));
    }

    return NextResponse.next();
  }

  // ── 5. DOCTOR WORKSPACE PROTECTION ─────────────────────────
  if (pathname === '/doctor/login') {
    if (session && session.role === 'doctor') {
      return NextResponse.redirect(new URL('/doctor/dashboard', request.url));
    }
    return NextResponse.next();
  }

  if (pathname.startsWith('/doctor')) {
    if (!session) {
      const loginUrl = new URL('/doctor/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (session.role !== 'doctor' && session.role !== 'admin') {
      const target = ROLE_DASHBOARDS[session.role] || '/login';
      return NextResponse.redirect(new URL(target, request.url));
    }

    return NextResponse.next();
  }

  // ── 6. ASHA WORKER WORKSPACE PROTECTION ────────────────────
  if (pathname.startsWith('/asha')) {
    if (!session) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (session.role !== 'asha' && session.role !== 'admin') {
      const target = ROLE_DASHBOARDS[session.role] || '/login';
      return NextResponse.redirect(new URL(target, request.url));
    }

    return NextResponse.next();
  }

  // ── 7. ANC WORKSPACE (Preserved per specifications) ─────────
  // ANC routes remain functional without introducing unapproved barriers
  if (pathname.startsWith('/anc')) {
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/login',
    '/change-password',
    '/admin/:path*',
    '/doctor/:path*',
    '/asha/:path*',
    '/anc/:path*',
  ],
};
