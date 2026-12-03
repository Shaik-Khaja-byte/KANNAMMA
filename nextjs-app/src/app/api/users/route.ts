// ═════════════════════════════════════════════════════════════════════
// /api/users — Users Query and Creation Policy Enforcement
// ═════════════════════════════════════════════════════════════════════

import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
import { query } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { RowDataPacket } from 'mysql2';

// POST /api/users — Disallow public self-registration per Stage 1 requirements
export async function POST() {
  return NextResponse.json(
    {
      error: 'Public registration is disabled. Staff accounts (ASHA workers and Doctors) must be created by a system administrator.',
    },
    { status: 403 }
  );
}

// GET /api/users — Lookup user or list users (Authenticated)
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(request);
    if ('errorResponse' in authResult) {
      return authResult.errorResponse;
    }

    const { user: currentUser } = authResult;
    const { searchParams } = new URL(request.url);
    const phone = searchParams.get('phone');
    const role = searchParams.get('role');

    if (phone && role) {
      const users = await query<RowDataPacket[]>(
        `SELECT id, username, phone, name, role, worker_id, license_number, facility_code, status, created_at
         FROM users 
         WHERE phone = ? AND role = ?
         LIMIT 1`,
        [phone.trim(), role]
      );

      if (users.length > 0) {
        return NextResponse.json(users[0]);
      }
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Listing all users is restricted to Administrators
    if (currentUser.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: only administrators can list all users' },
        { status: 403 }
      );
    }

    const users = await query<RowDataPacket[]>(
      `SELECT id, username, phone, name, role, worker_id, license_number, facility_code, status, created_at 
       FROM users 
       ORDER BY created_at DESC`
    );

    return NextResponse.json(users);
  } catch (error) {
    console.error('GET /api/users error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
