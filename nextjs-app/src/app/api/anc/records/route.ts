import { NextResponse } from 'next/server';
import { query } from '@/lib/mysql';
import { RowDataPacket } from 'mysql2';

export const dynamic = 'force-dynamic';

interface CountRow extends RowDataPacket {
  count: number;
}

async function getSafeCount(table: string): Promise<number> {
  try {
    const rows = await query<CountRow[]>(`SELECT COUNT(*) as count FROM ${table}`);
    return Number(rows[0]?.count ?? 0);
  } catch {
    return 0;
  }
}

async function getSafeRows(sql: string): Promise<RowDataPacket[]> {
  try {
    return await query<RowDataPacket[]>(sql);
  } catch {
    return [];
  }
}

export async function GET() {
  try {
    const [
      usersCount,
      mothersCount,
      ancCheckupsCount,
      doctorsCount,
      appointmentsCount,
      prescriptionsCount,
      consultationsCount,
      reportsCount,
      referralsCount,
      messagesCount,
      checkInsCount,
      journalCount,
      usersRows,
      mothersRows,
      ancCheckupsRows,
      doctorsRows,
      appointmentsRows,
      prescriptionsRows,
      consultationsRows,
      reportsRows,
      referralsRows,
      messagesRows,
      checkInsRows,
      journalRows,
    ] = await Promise.all([
      getSafeCount('users'),
      getSafeCount('mothers'),
      getSafeCount('anc_checkups'),
      getSafeCount('doctors'),
      getSafeCount('appointments'),
      getSafeCount('prescriptions'),
      getSafeCount('consultations'),
      getSafeCount('reports'),
      getSafeCount('referrals'),
      getSafeCount('messages'),
      getSafeCount('check_ins'),
      getSafeCount('journal_entries'),
      getSafeRows(
        'SELECT id, username, name, phone, role, worker_id, region, sector, status, created_at FROM users ORDER BY created_at DESC LIMIT 50'
      ),
      getSafeRows(
        'SELECT id, name, age, village, week, bp, hb_level, risk_level, anc_visits_completed, next_anc, assigned_doctor, phone, created_at FROM mothers ORDER BY created_at DESC LIMIT 50'
      ),
      getSafeRows(
        'SELECT id, mother_id, visit_number, visit_stage, checkup_date, gestational_week, bp_systolic, bp_diastolic, hb_level, blood_glucose, td_dose_given, ifa_tablets_given, high_risk_detected, recorded_by FROM anc_checkups ORDER BY checkup_date DESC, id DESC LIMIT 50'
      ),
      getSafeRows(
        'SELECT id, name, specialization, gender, hospital_name, hospital_address, contact_number, availability_status FROM doctors ORDER BY name ASC LIMIT 50'
      ),
      getSafeRows('SELECT * FROM appointments ORDER BY created_at DESC LIMIT 50'),
      getSafeRows('SELECT * FROM prescriptions ORDER BY created_at DESC LIMIT 50'),
      getSafeRows('SELECT * FROM consultations ORDER BY created_at DESC LIMIT 50'),
      getSafeRows('SELECT * FROM reports ORDER BY created_at DESC LIMIT 50'),
      getSafeRows('SELECT * FROM referrals ORDER BY created_at DESC LIMIT 50'),
      getSafeRows('SELECT * FROM messages ORDER BY created_at DESC LIMIT 50'),
      getSafeRows('SELECT * FROM check_ins ORDER BY created_at DESC LIMIT 50'),
      getSafeRows('SELECT * FROM journal_entries ORDER BY created_at DESC LIMIT 50'),
    ]);

    return NextResponse.json({
      counts: {
        users: usersCount,
        mothers: mothersCount,
        anc_checkups: ancCheckupsCount,
        doctors: doctorsCount,
        appointments: appointmentsCount,
        prescriptions: prescriptionsCount,
        consultations: consultationsCount,
        reports: reportsCount,
        referrals: referralsCount,
        messages: messagesCount,
        check_ins: checkInsCount,
        journal_entries: journalCount,
      },
      tables: {
        users: usersRows,
        mothers: mothersRows,
        anc_checkups: ancCheckupsRows,
        doctors: doctorsRows,
        appointments: appointmentsRows,
        prescriptions: prescriptionsRows,
        consultations: consultationsRows,
        reports: reportsRows,
        referrals: referralsRows,
        messages: messagesRows,
        check_ins: checkInsRows,
        journal_entries: journalRows,
      },
    });
  } catch (error) {
    console.error('GET /api/anc/records error:', error);
    return NextResponse.json({ error: 'Failed to load ANC database records' }, { status: 500 });
  }
}
