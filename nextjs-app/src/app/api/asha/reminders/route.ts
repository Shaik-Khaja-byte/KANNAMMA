import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { RowDataPacket } from 'mysql2';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const motherId = request.nextUrl.searchParams.get('mother_id');
    let sql = `
      SELECT ar.*, m.name AS mother_name, m.phone, m.village
      FROM asha_reminders ar
      JOIN mothers m ON ar.mother_id = m.id
      WHERE 1=1
    `;
    const params: unknown[] = [];
    if (motherId) {
      sql += ' AND ar.mother_id = ?';
      params.push(Number(motherId));
    }
    sql += ' ORDER BY ar.sent_at DESC, ar.id DESC';

    const rows = await query<RowDataPacket[]>(sql, params);
    return NextResponse.json(rows);
  } catch (error) {
    console.error('GET /api/asha/reminders error:', error);
    return NextResponse.json({ error: 'Failed to load reminders' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const body = await request.json();
    if (!body.mother_id || !body.message) {
      return NextResponse.json({ error: 'mother_id and message are required' }, { status: 400 });
    }

    const res = await execute(
      `INSERT INTO asha_reminders (asha_user_id, mother_id, channel, reminder_type, message, status, scheduled_at)
       VALUES (?, ?, ?, ?, ?, 'sent', ?)`,
      [
        auth.user.id,
        Number(body.mother_id),
        body.channel || 'sms',
        body.reminder_type || 'general',
        String(body.message).trim(),
        body.scheduled_at || null,
      ]
    );

    const rows = await query<RowDataPacket[]>(
      `SELECT ar.*, m.name AS mother_name, m.phone, m.village
       FROM asha_reminders ar JOIN mothers m ON ar.mother_id = m.id WHERE ar.id = ?`,
      [res.insertId]
    );
    return NextResponse.json(rows[0], { status: 201 });
  } catch (error) {
    console.error('POST /api/asha/reminders error:', error);
    return NextResponse.json({ error: 'Failed to send reminder' }, { status: 500 });
  }
}
