import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { RowDataPacket } from 'mysql2';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const rows = await query<RowDataPacket[]>(
      `SELECT r.*, m.village, m.phone, m.bp, m.hb_level, m.week, m.risk_level, m.nearest_hospital
       FROM referrals r
       LEFT JOIN mothers m ON r.mother_id = m.id
       ORDER BY FIELD(r.status, 'initiated', 'dispatched', 'en_route', 'admitted', 'resolved'), r.created_at DESC`
    );

    const logs = await query<RowDataPacket[]>('SELECT * FROM referral_logs ORDER BY id DESC');
    const logsByRef = new Map<number, RowDataPacket[]>();
    for (const l of logs) {
      const list = logsByRef.get(l.referral_id) || [];
      list.push(l);
      logsByRef.set(l.referral_id, list);
    }

    const enriched = rows.map((r) => ({
      ...r,
      logs: logsByRef.get(r.id) || [],
    }));

    return NextResponse.json(enriched);
  } catch (error) {
    console.error('GET /api/asha/emergencies error:', error);
    return NextResponse.json({ error: 'Failed to load emergencies' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const body = await request.json();
    if (!body.mother_id || !body.reason) {
      return NextResponse.json({ error: 'mother_id and reason are required' }, { status: 400 });
    }

    const mRows = await query<RowDataPacket[]>('SELECT * FROM mothers WHERE id = ?', [Number(body.mother_id)]);
    const mother = mRows[0];
    if (!mother) {
      return NextResponse.json({ error: 'Mother not found' }, { status: 404 });
    }

    const res = await execute(
      `INSERT INTO referrals (mother_id, mother_name, reason, source_phc, target_hospital, escort_asha, status, severity, eta_minutes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        mother.id,
        mother.name,
        String(body.reason).trim(),
        body.source_phc || `${mother.village || 'Field'} Sub-Center`,
        body.target_hospital || mother.nearest_hospital || 'District Referral Hospital',
        auth.user.name,
        body.status || 'initiated',
        body.severity || 'critical',
        body.eta_minutes ? Number(body.eta_minutes) : 20,
      ]
    );

    const timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    await execute(
      'INSERT INTO referral_logs (referral_id, time, text) VALUES (?, ?, ?)',
      [res.insertId, timeStr, `Emergency alert initiated by ${auth.user.name}: ${body.reason}`]
    );

    // Flag mother as high risk when an emergency is triggered
    await execute("UPDATE mothers SET risk_level = 'red', risk_score = GREATEST(risk_score, 85) WHERE id = ?", [
      mother.id,
    ]);

    const created = await query<RowDataPacket[]>('SELECT * FROM referrals WHERE id = ?', [res.insertId]);
    return NextResponse.json(created[0], { status: 201 });
  } catch (error) {
    console.error('POST /api/asha/emergencies error:', error);
    return NextResponse.json({ error: 'Failed to trigger emergency alert' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const body = await request.json();
    if (!body.id || !body.status) {
      return NextResponse.json({ error: 'id and status are required' }, { status: 400 });
    }

    const isResolved = body.status === 'resolved';
    await execute(
      `UPDATE referrals SET
        status = ?,
        resolution_note = COALESCE(?, resolution_note),
        resolved_at = ${isResolved ? 'NOW()' : 'resolved_at'}
       WHERE id = ?`,
      [body.status, body.resolution_note || null, Number(body.id)]
    );

    const timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const logText = body.log_note || `Status updated to ${body.status} by ${auth.user.name}`;
    await execute('INSERT INTO referral_logs (referral_id, time, text) VALUES (?, ?, ?)', [
      Number(body.id),
      timeStr,
      logText,
    ]);

    const rows = await query<RowDataPacket[]>('SELECT * FROM referrals WHERE id = ?', [Number(body.id)]);
    return NextResponse.json(rows[0] || {});
  } catch (error) {
    console.error('PATCH /api/asha/emergencies error:', error);
    return NextResponse.json({ error: 'Failed to update emergency' }, { status: 500 });
  }
}
