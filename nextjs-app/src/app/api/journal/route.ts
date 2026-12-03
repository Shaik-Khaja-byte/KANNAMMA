import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { RowDataPacket } from 'mysql2';

// POST /api/journal
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const sql = `
      INSERT INTO journal_entries (mother_id, date, mood, text, symptoms)
      VALUES (?, ?, ?, ?, ?)
    `;

    const result = await execute(sql, [
      body.mother_id || body.motherId || null,
      body.date || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      body.mood || 'neutral',
      body.text || '',
      JSON.stringify(body.symptoms || []),
    ]);

    const entries = await query<RowDataPacket[]>('SELECT * FROM journal_entries WHERE id = ?', [result.insertId]);
    return NextResponse.json(entries[0] || { id: result.insertId }, { status: 201 });
  } catch (error) {
    console.error('POST /api/journal error:', error);
    return NextResponse.json({ error: 'Failed to save journal entry' }, { status: 500 });
  }
}

// GET /api/journal
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const motherId = searchParams.get('mother_id');

    let sql = 'SELECT * FROM journal_entries';
    const params: unknown[] = [];

    if (motherId) {
      sql += ' WHERE mother_id = ?';
      params.push(Number(motherId));
    }
    sql += ' ORDER BY created_at DESC';

    const entries = await query<RowDataPacket[]>(sql, params);
    return NextResponse.json(entries);
  } catch (error) {
    console.error('GET /api/journal error:', error);
    return NextResponse.json({ error: 'Failed to fetch journal entries' }, { status: 500 });
  }
}

// DELETE /api/journal?id=...
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id'));
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: 'Invalid journal id' }, { status: 400 });
    }
    await execute('DELETE FROM journal_entries WHERE id = ?', [id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/journal error:', error);
    return NextResponse.json({ error: 'Failed to delete journal entry' }, { status: 500 });
  }
}
