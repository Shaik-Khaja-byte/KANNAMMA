import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { RowDataPacket } from 'mysql2';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const todayStr = new Date().toISOString().split('T')[0];

    const [mothers, activeReferrals, pendingTasks, todaysVisits, missedVisits] = await Promise.all([
      query<RowDataPacket[]>('SELECT * FROM mothers ORDER BY risk_score DESC, created_at DESC'),
      query<RowDataPacket[]>(
        "SELECT * FROM referrals WHERE status != 'resolved' ORDER BY created_at DESC"
      ),
      query<RowDataPacket[]>(
        "SELECT * FROM daily_tasks WHERE status = 'pending' ORDER BY FIELD(priority, 'high', 'medium', 'low'), created_at DESC"
      ),
      query<RowDataPacket[]>(
        'SELECT * FROM home_visits WHERE visit_date = ?',
        [todayStr]
      ),
      query<RowDataPacket[]>(
        "SELECT COUNT(*) AS cnt FROM home_visits WHERE status = 'missed' OR (status = 'scheduled' AND visit_date < ?)",
        [todayStr]
      ),
    ]);

    const totalMothers = mothers.length;
    const highRiskCount = mothers.filter((m) => m.risk_level === 'red').length;
    const moderateRiskCount = mothers.filter((m) => m.risk_level === 'yellow').length;
    const missedAncFromMothers = mothers.filter(
      (m) => Number(m.missed_checkins || 0) > 0 || Number(m.missed_meds_count || 0) > 0
    ).length;
    const missedAncCount = Math.max(
      missedAncFromMothers,
      Number((missedVisits[0] as { cnt?: number })?.cnt || 0)
    );
    const activeEmergenciesCount = activeReferrals.length;
    const pendingFollowupsCount = pendingTasks.length;
    const todaysVisitsCount = todaysVisits.length;

    return NextResponse.json({
      kpis: {
        totalMothers,
        highRiskCount,
        moderateRiskCount,
        missedAncCount,
        activeEmergenciesCount,
        pendingFollowupsCount,
        todaysVisitsCount,
      },
      lastSyncedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('GET /api/asha/dashboard error:', error);
    return NextResponse.json({ error: 'Failed to load dashboard metrics' }, { status: 500 });
  }
}
