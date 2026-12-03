// ═════════════════════════════════════════════════════════════════════
// POST /api/auth/logout — Safe Server-Side Session Invalidation
// ═════════════════════════════════════════════════════════════════════

import { NextRequest, NextResponse } from 'next/server';
import {
  getSessionTokenFromRequest,
  revokeSession,
  SESSION_COOKIE_NAME,
} from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const token = await getSessionTokenFromRequest(request);

    if (token) {
      await revokeSession(token);
    }

    const response = NextResponse.json({ message: 'Signed out successfully' });

    // Clear session cookie
    response.cookies.set(SESSION_COOKIE_NAME, '', {
      path: '/',
      httpOnly: true,
      expires: new Date(0),
      maxAge: 0,
    });

    return response;
  } catch (error) {
    console.error('POST /api/auth/logout error:', error);
    // Still clear the cookie even if backend error occurred
    const response = NextResponse.json({ message: 'Signed out' });
    response.cookies.set(SESSION_COOKIE_NAME, '', {
      path: '/',
      httpOnly: true,
      expires: new Date(0),
      maxAge: 0,
    });
    return response;
  }
}
