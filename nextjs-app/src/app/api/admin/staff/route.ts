// ═════════════════════════════════════════════════════════════════════
// /api/admin/staff — Administrator Staff Account Management (ASHA & Doctors)
// ═════════════════════════════════════════════════════════════════════

import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
import {
  requireAuth,
  hashPassword,
  normalizeUsername,
  revokeAllUserSessions,
  UserRole,
} from '@/lib/auth';
import { query, execute } from '@/lib/mysql';
import { RowDataPacket } from 'mysql2';

// ── GET /api/admin/staff — List Managed Accounts ─────────────
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(request, ['admin']);
    if ('errorResponse' in authResult) {
      return authResult.errorResponse;
    }

    const rows = await query<RowDataPacket[]>(
      `SELECT 
        id, username, phone, name, role, worker_id, license_number, facility_code,
        status, must_change_password, created_at, updated_at
      FROM users
      WHERE role IN ('asha', 'doctor', 'anc')
      ORDER BY created_at DESC`
    );

    return NextResponse.json({ staff: rows });
  } catch (error) {
    console.error('GET /api/admin/staff error:', error);
    return NextResponse.json(
      { error: 'Failed to retrieve staff accounts' },
      { status: 500 }
    );
  }
}

// ── POST /api/admin/staff — Create ASHA Worker or Doctor Account ───
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth(request, ['admin']);
    if ('errorResponse' in authResult) {
      return authResult.errorResponse;
    }

    const body = await request.json();
    const { name, username, phone, role, password, workerId, licenseNumber } = body;

    // 1. Validate required fields
    if (!name || !username || !password || !role) {
      return NextResponse.json(
        { error: 'Name, username, role, and temporary password are required' },
        { status: 400 }
      );
    }

    // 2. Strict Role Enforcement — Only ASHA and Doctor accounts allowed
    if (role !== 'asha' && role !== 'doctor') {
      return NextResponse.json(
        { error: 'Staff account creation is only permitted for ASHA workers and Doctors' },
        { status: 400 }
      );
    }

    // 3. Password length requirement
    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Temporary password must be at least 8 characters long' },
        { status: 400 }
      );
    }

    const cleanUsername = normalizeUsername(username);
    const cleanPhone = phone ? phone.trim() : null;

    // 4. Duplicate Check
    const existing = await query<RowDataPacket[]>(
      'SELECT id, username FROM users WHERE username = ? OR (phone IS NOT NULL AND phone = ?) LIMIT 1',
      [cleanUsername, cleanPhone || '__NO_PHONE__']
    );

    if (existing.length > 0) {
      return NextResponse.json(
        { error: 'An account with this username or phone number already exists' },
        { status: 409 }
      );
    }

    // 5. Hash password and insert user with must_change_password = 1
    const passwordHash = await hashPassword(password);

    const result = await execute(
      `INSERT INTO users (
        username, phone, name, role, password_hash, worker_id, license_number,
        status, must_change_password
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', 1)`,
      [
        cleanUsername,
        cleanPhone,
        name.trim(),
        role as UserRole,
        passwordHash,
        workerId ? workerId.trim() : null,
        licenseNumber ? licenseNumber.trim() : null,
      ]
    );

    const createdRows = await query<RowDataPacket[]>(
      `SELECT 
        id, username, phone, name, role, worker_id, license_number,
        status, must_change_password, created_at
      FROM users WHERE id = ?`,
      [result.insertId]
    );

    return NextResponse.json(
      {
        message: `${role === 'asha' ? 'ASHA Worker' : 'Doctor'} account created successfully`,
        user: createdRows[0],
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/admin/staff error:', error);
    return NextResponse.json(
      { error: 'Failed to create staff account' },
      { status: 500 }
    );
  }
}

// ── PATCH /api/admin/staff — Toggle Active / Disabled Status ───────
export async function PATCH(request: NextRequest) {
  try {
    const authResult = await requireAuth(request, ['admin']);
    if ('errorResponse' in authResult) {
      return authResult.errorResponse;
    }

    const { user: adminUser } = authResult;
    const body = await request.json();
    const { userId, status } = body;

    if (!userId || !status || (status !== 'active' && status !== 'disabled')) {
      return NextResponse.json(
        { error: 'Valid userId and status (active or disabled) are required' },
        { status: 400 }
      );
    }

    const targetId = Number(userId);

    // Prevent administrator from disabling their own account
    if (targetId === adminUser.id) {
      return NextResponse.json(
        { error: 'Administrators cannot disable their own account' },
        { status: 400 }
      );
    }

    // Target must exist and must not be an admin
    const targetRows = await query<RowDataPacket[]>(
      'SELECT id, role, status FROM users WHERE id = ? LIMIT 1',
      [targetId]
    );

    if (targetRows.length === 0) {
      return NextResponse.json({ error: 'Staff account not found' }, { status: 404 });
    }

    const targetUser = targetRows[0];
    if (targetUser.role === 'admin') {
      return NextResponse.json(
        { error: 'Administrator accounts cannot be modified via staff management' },
        { status: 403 }
      );
    }

    // Update status in MySQL
    await execute('UPDATE users SET status = ?, updated_at = NOW() WHERE id = ?', [
      status,
      targetId,
    ]);

    // If disabling, revoke all active sessions immediately
    if (status === 'disabled') {
      await revokeAllUserSessions(targetId);
    }

    return NextResponse.json({
      message: `Account status updated to ${status}`,
      userId: targetId,
      status,
    });
  } catch (error) {
    console.error('PATCH /api/admin/staff error:', error);
    return NextResponse.json(
      { error: 'Failed to update account status' },
      { status: 500 }
    );
  }
}
