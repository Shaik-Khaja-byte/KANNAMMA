import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { RowDataPacket } from 'mysql2';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const rows = await query<RowDataPacket[]>(
      `SELECT id, username, name, phone, role, worker_id, facility_code, region, sector, assigned_village
       FROM users WHERE id = ?`,
      [auth.user.id]
    );
    const userRow = rows[0] || auth.user;

    const countRows = await query<(RowDataPacket & { total: number })[]>(
      'SELECT COUNT(*) AS total FROM mothers'
    );
    const motherCount = Number(countRows[0]?.total || 0);

    return NextResponse.json({
      id: userRow.id,
      username: userRow.username,
      name: userRow.name,
      phone: userRow.phone || '',
      role: userRow.role,
      workerId: userRow.worker_id || `ASHA-${String(userRow.id).padStart(4, '0')}`,
      facilityCode: userRow.facility_code || 'PHC-01',
      region: userRow.region || 'Bengaluru Rural',
      sector: userRow.sector || 'Ramapura PHC Sector',
      assignedVillage: userRow.assigned_village || 'Ramapura',
      motherCount,
    });
  } catch (error) {
    console.error('GET /api/asha/profile error:', error);
    return NextResponse.json({ error: 'Failed to load ASHA profile' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const body = await request.json();
    await execute(
      `UPDATE users SET region = ?, sector = ?, assigned_village = ?, phone = ?, updated_at = NOW() WHERE id = ?`,
      [
        body.region || 'Bengaluru Rural',
        body.sector || 'Ramapura PHC Sector',
        body.assignedVillage || 'Ramapura',
        body.phone || null,
        auth.user.id,
      ]
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('PUT /api/asha/profile error:', error);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}
