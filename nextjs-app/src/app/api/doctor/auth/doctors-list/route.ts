import { NextResponse } from 'next/server';
import { query } from '@/lib/mysql';
import { RowDataPacket } from 'mysql2';

export const dynamic = 'force-dynamic';

// Safe public directory of registered doctor names & hospitals for /doctor/login selector
export async function GET() {
  try {
    const rows = await query<RowDataPacket[]>(
      `SELECT id, name, specialization, hospital_name, gender
       FROM doctors
       ORDER BY name ASC`
    );
    return NextResponse.json({ doctors: rows });
  } catch (error) {
    console.error('GET /api/doctor/auth/doctors-list error:', error);
    return NextResponse.json({ doctors: [] }, { status: 500 });
  }
}
