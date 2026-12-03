import { NextRequest, NextResponse } from 'next/server';
import { query, withTransaction } from '@/lib/mysql';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

// POST /api/referrals
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const refId = await withTransaction(async (conn) => {
      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO referrals (
          mother_id, mother_name, reason, source_phc, target_hospital,
          doctor_in_charge, escort_asha, status, eta_minutes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          body.mother_id || body.motherId || null,
          body.mother_name || body.motherName || '',
          body.reason || '',
          body.source_phc || body.sourcePHC || '',
          body.target_hospital || body.targetHospital || '',
          body.doctor_in_charge || body.doctorInCharge || '',
          body.escort_asha || body.escortAsha || body.escortAshaName || '',
          body.status || 'initiated',
          body.eta_minutes || body.etaMinutes || 25,
        ]
      );

      const insertedId = result.insertId;
      const timeStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
      await conn.execute(
        'INSERT INTO referral_logs (referral_id, time, text) VALUES (?, ?, ?)',
        [insertedId, timeStr, 'Referral initialized from operations center.']
      );

      return insertedId;
    });

    const referral = await query<RowDataPacket[]>('SELECT * FROM referrals WHERE id = ?', [refId]);
    const logs = await query<RowDataPacket[]>('SELECT * FROM referral_logs WHERE referral_id = ? ORDER BY id ASC', [refId]);

    return NextResponse.json({ ...referral[0], timelineLogs: logs }, { status: 201 });
  } catch (error) {
    console.error('POST /api/referrals error:', error);
    return NextResponse.json({ error: 'Failed to create referral' }, { status: 500 });
  }
}

// GET /api/referrals
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');

    let sql = 'SELECT * FROM referrals WHERE 1=1';
    const params: unknown[] = [];

    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }
    sql += ' ORDER BY created_at DESC';

    const referrals = await query<RowDataPacket[]>(sql, params);

    const result = await Promise.all(
      referrals.map(async (r) => {
        const logs = await query<RowDataPacket[]>(
          'SELECT * FROM referral_logs WHERE referral_id = ? ORDER BY id ASC',
          [r.id]
        );
        return {
          ...r,
          timelineLogs: logs,
        };
      })
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error('GET /api/referrals error:', error);
    return NextResponse.json({ error: 'Failed to fetch referrals' }, { status: 500 });
  }
}

// PUT /api/referrals — Update referral status
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.id) {
      return NextResponse.json({ error: 'Referral ID required' }, { status: 400 });
    }

    const timeStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });

    let eta = body.eta_minutes;
    if (!eta) {
      if (body.status === 'dispatched') eta = 20;
      else if (body.status === 'en_route') eta = 10;
      else if (body.status === 'admitted') eta = 0;
      else eta = 25;
    }

    await withTransaction(async (conn) => {
      await conn.execute(
        'UPDATE referrals SET status = ?, eta_minutes = ? WHERE id = ?',
        [body.status, eta, body.id]
      );
      await conn.execute(
        'INSERT INTO referral_logs (referral_id, time, text) VALUES (?, ?, ?)',
        [body.id, timeStr, body.log_text || body.logText || `Status updated to ${body.status.replace('_', ' ')}.`]
      );
    });

    const referral = await query<RowDataPacket[]>('SELECT * FROM referrals WHERE id = ?', [body.id]);
    const logs = await query<RowDataPacket[]>('SELECT * FROM referral_logs WHERE referral_id = ? ORDER BY id ASC', [body.id]);
    return NextResponse.json({ ...referral[0], timelineLogs: logs });
  } catch (error) {
    console.error('PUT /api/referrals error:', error);
    return NextResponse.json({ error: 'Failed to update referral' }, { status: 500 });
  }
}
