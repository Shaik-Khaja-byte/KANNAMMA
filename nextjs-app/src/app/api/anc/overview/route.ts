import { NextResponse } from 'next/server';
import { query } from '@/lib/mysql';
import { RowDataPacket } from 'mysql2';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [
      mothers,
      checkups,
      ashaWorkers,
      doctors,
      appointments,
      reports,
      referrals,
      referralLogs,
      messages,
    ] = await Promise.all([
      query<RowDataPacket[]>('SELECT * FROM mothers ORDER BY risk_score DESC, created_at DESC'),
      query<RowDataPacket[]>(
        'SELECT * FROM anc_checkups ORDER BY checkup_date DESC, visit_number DESC, id DESC'
      ),
      query<RowDataPacket[]>(
        `SELECT id, username, name, phone, worker_id, region, sector, assigned_village
         FROM users WHERE role = 'asha' AND status = 'active' ORDER BY name ASC`
      ),
      query<RowDataPacket[]>(
        `SELECT id, name, specialization, hospital_name, availability_status
         FROM doctors ORDER BY name ASC`
      ),
      query<RowDataPacket[]>('SELECT * FROM appointments ORDER BY date ASC, time ASC'),
      query<RowDataPacket[]>('SELECT * FROM reports ORDER BY created_at DESC'),
      query<RowDataPacket[]>('SELECT * FROM referrals ORDER BY created_at DESC'),
      query<RowDataPacket[]>('SELECT * FROM referral_logs ORDER BY id ASC'),
      query<RowDataPacket[]>("SELECT * FROM messages WHERE module = 'anc' ORDER BY created_at ASC"),
    ]);

    const logsByRef = new Map<number, RowDataPacket[]>();
    for (const l of referralLogs) {
      const list = logsByRef.get(Number(l.referral_id)) || [];
      list.push(l);
      logsByRef.set(Number(l.referral_id), list);
    }

    const enrichedReferrals = referrals.map((r) => ({
      ...r,
      timelineLogs: logsByRef.get(Number(r.id)) || [],
    }));

    return NextResponse.json({
      mothers,
      checkups,
      ashaWorkers,
      doctors,
      appointments,
      reports,
      referrals: enrichedReferrals,
      messages,
      today: new Date().toISOString().split('T')[0],
    });
  } catch (error) {
    console.error('GET /api/anc/overview error:', error);
    return NextResponse.json({ error: 'Failed to load ANC overview' }, { status: 500 });
  }
}
