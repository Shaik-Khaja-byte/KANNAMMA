import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { RowDataPacket } from 'mysql2';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request, ['doctor', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const rows = await query<RowDataPacket[]>(
      `SELECT id, user_id, name, specialization, gender, hospital_name, hospital_address,
              contact_number, availability_status
       FROM doctors
       WHERE user_id = ? OR LOWER(name) = LOWER(?)
       LIMIT 1`,
      [auth.user.id, auth.user.name]
    );

    if (rows.length > 0) {
      return NextResponse.json({ doctor: rows[0] });
    }

    return NextResponse.json({
      doctor: {
        id: null,
        user_id: auth.user.id,
        name: auth.user.name,
        specialization: 'Medical Officer / Admin',
        gender: 'female',
        hospital_name: auth.user.facility_code || 'Kannamma Central Hub',
        hospital_address: '',
        contact_number: auth.user.phone || '',
        availability_status: 'available',
      },
    });
  } catch (error) {
    console.error('GET /api/doctor/me error:', error);
    return NextResponse.json({ error: 'Failed to load doctor profile' }, { status: 500 });
  }
}
