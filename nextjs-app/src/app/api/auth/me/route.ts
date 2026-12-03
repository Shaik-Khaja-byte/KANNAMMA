// ═════════════════════════════════════════════════════════════════════
// GET /api/auth/me — Return Current Authenticated User Session
// ═════════════════════════════════════════════════════════════════════

import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
import { requireAuth } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(request);
    if ('errorResponse' in authResult) {
      return authResult.errorResponse;
    }

    const { user } = authResult;
    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        phone: user.phone,
        name: user.name,
        role: user.role,
        worker_id: user.worker_id,
        license_number: user.license_number,
        facility_code: user.facility_code,
        status: user.status,
        must_change_password: user.must_change_password,
        created_at: user.created_at,
      },
    });
  } catch (error) {
    console.error('GET /api/auth/me error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
