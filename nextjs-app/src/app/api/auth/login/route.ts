// ═════════════════════════════════════════════════════════════════════
// POST /api/auth/login — Server-Validated Secure Login
// ═════════════════════════════════════════════════════════════════════

import { NextRequest, NextResponse } from 'next/server';
import {
  query,
} from '@/lib/mysql';
import {
  verifyPassword,
  createSession,
  recordLoginAttempt,
  checkRateLimit,
  normalizeUsername,
  SESSION_COOKIE_OPTIONS,
  UserRow,
} from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const identifier = body.identifier || body.username || body.phone;
    const password = body.password;

    // Validate presence of credentials
    if (!identifier || !password) {
      return NextResponse.json(
        { error: 'Username/phone and password are required' },
        { status: 400 }
      );
    }

    const cleanId = normalizeUsername(identifier);
    const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || '127.0.0.1';

    // 1. Check Rate Limiting
    const rateCheck = await checkRateLimit(cleanId, clientIp);
    if (rateCheck.blocked) {
      return NextResponse.json(
        {
          error: 'Too many failed login attempts. Please wait 15 minutes before trying again.',
          retryAfterSeconds: rateCheck.retryAfterSeconds,
        },
        { status: 429 }
      );
    }

    // 2. Query User by normalized username or phone
    const users = await query<UserRow[]>(
      `SELECT * FROM users 
       WHERE username = ? OR phone = ?
       LIMIT 1`,
      [cleanId, cleanId]
    );

    // Generic error helper to prevent username enumeration
    const genericAuthError = async () => {
      await recordLoginAttempt(cleanId, clientIp, false);
      return NextResponse.json(
        { error: 'Invalid username or password' },
        { status: 401 }
      );
    };

    if (!users || users.length === 0) {
      return genericAuthError();
    }

    const user = users[0];

    // 3. Verify Password Hash
    const passwordValid = await verifyPassword(password, user.password_hash);
    if (!passwordValid) {
      return genericAuthError();
    }

    // 4. Verify Account Status
    if (user.status !== 'active') {
      await recordLoginAttempt(cleanId, clientIp, false);
      return NextResponse.json(
        { error: 'Account has been disabled. Please contact an administrator.' },
        { status: 403 }
      );
    }

    // 5. Create Server-Side Session
    const { cookieValue } = await createSession({
      id: user.id,
      username: user.username,
      phone: user.phone,
      name: user.name,
      role: user.role,
      worker_id: user.worker_id,
      license_number: user.license_number,
      facility_code: user.facility_code,
      status: user.status,
      must_change_password: Boolean(user.must_change_password),
      created_at: user.created_at,
    });

    // 6. Record Successful Login Attempt
    await recordLoginAttempt(cleanId, clientIp, true);

    // 7. Assemble Safe User Response and Set HttpOnly Cookie
    const response = NextResponse.json({
      message: 'Authentication successful',
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        status: user.status,
        must_change_password: Boolean(user.must_change_password),
      },
    });

    response.cookies.set(SESSION_COOKIE_OPTIONS.name, cookieValue, {
      ...SESSION_COOKIE_OPTIONS,
    });

    return response;
  } catch (error) {
    console.error('POST /api/auth/login error:', error);
    return NextResponse.json(
      { error: 'Authentication service temporarily unavailable. Please verify database connection.' },
      { status: 500 }
    );
  }
}
