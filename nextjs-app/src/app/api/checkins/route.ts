import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { RowDataPacket } from 'mysql2';

// POST /api/checkins
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const sql = `
      INSERT INTO check_ins (mother_id, answers, alerts)
      VALUES (?, ?, ?)
    `;

    const result = await execute(sql, [
      body.mother_id || body.motherId || null,
      JSON.stringify(body.answers || {}),
      JSON.stringify(body.alerts || []),
    ]);

    const checkins = await query<RowDataPacket[]>('SELECT * FROM check_ins WHERE id = ?', [result.insertId]);
    return NextResponse.json(checkins[0] || { id: result.insertId }, { status: 201 });
  } catch (error) {
    console.error('POST /api/checkins error:', error);
    return NextResponse.json({ error: 'Failed to save check-in' }, { status: 500 });
  }
}

// GET /api/checkins
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const motherId = searchParams.get('mother_id');

    let sql = 'SELECT * FROM check_ins';
    const params: unknown[] = [];

    if (motherId) {
      sql += ' WHERE mother_id = ?';
      params.push(Number(motherId));
    }
    sql += ' ORDER BY created_at DESC';

    const checkins = await query<RowDataPacket[]>(sql, params);
    return NextResponse.json(checkins);
  } catch (error) {
    console.error('GET /api/checkins error:', error);
    return NextResponse.json({ error: 'Failed to fetch check-ins' }, { status: 500 });
  }
}
