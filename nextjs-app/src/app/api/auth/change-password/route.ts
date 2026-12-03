// ═════════════════════════════════════════════════════════════════════
// POST /api/auth/change-password — Enforced Password Change
// ═════════════════════════════════════════════════════════════════════

import { NextRequest, NextResponse } from 'next/server';
import {
  requireAuth,
  hashPassword,
  verifyPassword,
  UserRow,
  createSession,
  revokeSession,
  getSessionTokenFromRequest,
  SESSION_COOKIE_OPTIONS,
} from '@/lib/auth';
import { query, execute } from '@/lib/mysql';

export async function POST(request: NextRequest) {
  try {
    // 1. Enforce authentication
    const authResult = await requireAuth(request);
    if ('errorResponse' in authResult) {
      return authResult.errorResponse;
    }

    const { user } = authResult;
    const body = await request.json();
    const { currentPassword, newPassword, confirmPassword } = body;

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: 'Current password and new password are required' },
        { status: 400 }
      );
    }

    if (confirmPassword && newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: 'New password and confirmation do not match' },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: 'New password must be at least 8 characters long' },
        { status: 400 }
      );
    }

    // 2. Fetch current user with password hash
    const userRows = await query<UserRow[]>(
      'SELECT * FROM users WHERE id = ? LIMIT 1',
      [user.id]
    );

    if (!userRows || userRows.length === 0) {
      return NextResponse.json({ error: 'User record not found' }, { status: 404 });
    }

    const currentUser = userRows[0];

    // 3. Verify current password
    const matchesCurrent = await verifyPassword(currentPassword, currentUser.password_hash);
    if (!matchesCurrent) {
      return NextResponse.json(
        { error: 'Current password is incorrect' },
        { status: 400 }
      );
    }

    // 4. Ensure new password is not identical to current
    if (currentPassword === newPassword) {
      return NextResponse.json(
        { error: 'New password must be different from current password' },
        { status: 400 }
      );
    }

    // 5. Hash new password and update record in MySQL
    const newHash = await hashPassword(newPassword);

    await execute(
      'UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = NOW() WHERE id = ?',
      [newHash, user.id]
    );

    // 6. Invalidate previous session and create refreshed session
    const oldToken = await getSessionTokenFromRequest(request);
    if (oldToken) {
      await revokeSession(oldToken);
    }

    const updatedUser = {
      ...user,
      must_change_password: false,
    };

    const { cookieValue } = await createSession(updatedUser);

    const response = NextResponse.json({
      message: 'Password changed successfully',
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        must_change_password: false,
      },
    });

    response.cookies.set(SESSION_COOKIE_OPTIONS.name, cookieValue, {
      ...SESSION_COOKIE_OPTIONS,
    });

    return response;
  } catch (error) {
    console.error('POST /api/auth/change-password error:', error);
    return NextResponse.json(
      { error: 'Failed to update password. Please try again.' },
      { status: 500 }
    );
  }
}
