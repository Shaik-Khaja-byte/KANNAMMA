// ═════════════════════════════════════════════════════════════════════
// GET /api/admin — Database-wide statistics and records (Protected)
// ═════════════════════════════════════════════════════════════════════

import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
import { query } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { RowDataPacket } from 'mysql2';

interface CountRow extends RowDataPacket {
  count: number;
}

export async function GET(request: NextRequest) {
  try {
    // Restrict access to authenticated administrators and ANC coordinators
    const authResult = await requireAuth(request, ['admin', 'anc']);
    if ('errorResponse' in authResult) {
      return authResult.errorResponse;
    }

    const getCount = async (sql: string): Promise<number> => {
      const rows = await query<CountRow[]>(sql);
      return rows[0]?.count ?? 0;
    };

    const stats = {
      mothers: await getCount('SELECT COUNT(*) as count FROM mothers'),
      mothers_high_risk: await getCount("SELECT COUNT(*) as count FROM mothers WHERE risk_level = 'red'"),
      mothers_medium_risk: await getCount("SELECT COUNT(*) as count FROM mothers WHERE risk_level = 'yellow'"),
      mothers_low_risk: await getCount("SELECT COUNT(*) as count FROM mothers WHERE risk_level = 'green'"),
      appointments: await getCount('SELECT COUNT(*) as count FROM appointments'),
      appointments_scheduled: await getCount("SELECT COUNT(*) as count FROM appointments WHERE status = 'scheduled'"),
      appointments_completed: await getCount("SELECT COUNT(*) as count FROM appointments WHERE status = 'completed'"),
      prescriptions: await getCount('SELECT COUNT(*) as count FROM prescriptions'),
      consultations: await getCount('SELECT COUNT(*) as count FROM consultations'),
      reports: await getCount('SELECT COUNT(*) as count FROM reports'),
      reports_pending: await getCount("SELECT COUNT(*) as count FROM reports WHERE status = 'pending'"),
      referrals: await getCount('SELECT COUNT(*) as count FROM referrals'),
      referrals_active: await getCount("SELECT COUNT(*) as count FROM referrals WHERE status != 'admitted'"),
      messages: await getCount('SELECT COUNT(*) as count FROM messages'),
      check_ins: await getCount('SELECT COUNT(*) as count FROM check_ins'),
      journal_entries: await getCount('SELECT COUNT(*) as count FROM journal_entries'),
      users: await getCount('SELECT COUNT(*) as count FROM users'),
    };

    // Recent records from MySQL
    const recent_mothers = await query('SELECT id, name, age, village, risk_level, week, phone, created_at FROM mothers ORDER BY created_at DESC LIMIT 20');
    const recent_appointments = await query('SELECT * FROM appointments ORDER BY created_at DESC LIMIT 20');
    const recent_prescriptions = await query('SELECT * FROM prescriptions ORDER BY created_at DESC LIMIT 10');
    const recent_consultations = await query('SELECT * FROM consultations ORDER BY created_at DESC LIMIT 10');
    const recent_reports = await query('SELECT * FROM reports ORDER BY created_at DESC LIMIT 10');
    const recent_referrals = await query('SELECT * FROM referrals ORDER BY created_at DESC LIMIT 10');
    const recent_messages = await query('SELECT * FROM messages ORDER BY created_at DESC LIMIT 20');
    const recent_checkins = await query('SELECT * FROM check_ins ORDER BY created_at DESC LIMIT 10');
    const recent_journal = await query('SELECT * FROM journal_entries ORDER BY created_at DESC LIMIT 10');
    const recent_users = await query('SELECT id, username, name, phone, role, status, created_at FROM users ORDER BY created_at DESC LIMIT 10');

    return NextResponse.json({
      stats,
      counts: {
        users: stats.users,
        mothers: stats.mothers,
        appointments: stats.appointments,
        prescriptions: stats.prescriptions,
        consultations: stats.consultations,
        reports: stats.reports,
        referrals: stats.referrals,
        messages: stats.messages,
        check_ins: stats.check_ins,
        journal_entries: stats.journal_entries,
      },
      tables: {
        users: recent_users,
        mothers: recent_mothers,
        appointments: recent_appointments,
        prescriptions: recent_prescriptions,
        consultations: recent_consultations,
        reports: recent_reports,
        referrals: recent_referrals,
        messages: recent_messages,
        check_ins: recent_checkins,
        journal_entries: recent_journal,
      },
      recent_mothers,
      recent_appointments,
      recent_prescriptions,
      recent_consultations,
      recent_reports,
      recent_referrals,
      recent_messages,
      recent_checkins,
      recent_journal,
      recent_users,
    });
  } catch (error) {
    console.error('GET /api/admin error:', error);
    return NextResponse.json({ error: 'Failed to fetch admin data' }, { status: 500 });
  }
}
