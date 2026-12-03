import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { RowDataPacket } from 'mysql2';

// POST /api/reports
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const sql = `
      INSERT INTO reports (
        mother_id, mother_name, category, file_name, file_size, date, verified, verified_by, notes, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const result = await execute(sql, [
      body.mother_id || body.motherId || null,
      body.mother_name || body.motherName || '',
      body.category || 'blood',
      body.file_name || body.fileName || '',
      body.file_size || body.fileSize || '',
      body.date || new Date().toISOString().split('T')[0],
      body.verified ? 1 : 0,
      body.verified_by || body.verifiedBy || null,
      body.notes || '',
      body.status || 'pending',
    ]);

    const report = await query<RowDataPacket[]>('SELECT * FROM reports WHERE id = ?', [result.insertId]);
    return NextResponse.json(report[0] || { id: result.insertId }, { status: 201 });
  } catch (error) {
    console.error('POST /api/reports error:', error);
    return NextResponse.json({ error: 'Failed to create report' }, { status: 500 });
  }
}

// GET /api/reports
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const motherId = searchParams.get('mother_id');
    const verified = searchParams.get('verified');

    let sql = 'SELECT * FROM reports WHERE 1=1';
    const params: unknown[] = [];

    if (category) {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (motherId) {
      sql += ' AND mother_id = ?';
      params.push(Number(motherId));
    }
    if (verified !== null && verified !== undefined && verified !== '') {
      sql += ' AND verified = ?';
      params.push(Number(verified));
    }

    sql += ' ORDER BY created_at DESC';
    const reports = await query<RowDataPacket[]>(sql, params);
    return NextResponse.json(reports);
  } catch (error) {
    console.error('GET /api/reports error:', error);
    return NextResponse.json({ error: 'Failed to fetch reports' }, { status: 500 });
  }
}

// PUT /api/reports — Verify/Reject report
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.id) {
      return NextResponse.json({ error: 'Report ID required' }, { status: 400 });
    }

    const fields: string[] = [];
    const values: unknown[] = [];

    if (body.verified !== undefined) {
      fields.push('verified = ?');
      values.push(body.verified ? 1 : 0);
    }
    if (body.verified_by || body.verifiedBy) {
      fields.push('verified_by = ?');
      values.push(body.verified_by || body.verifiedBy);
    }
    if (body.notes) {
      fields.push('notes = ?');
      values.push(body.notes);
    }
    if (body.status) {
      fields.push('status = ?');
      values.push(body.status);
    }

    if (fields.length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    values.push(body.id);
    await execute(`UPDATE reports SET ${fields.join(', ')} WHERE id = ?`, values);
    const updated = await query<RowDataPacket[]>('SELECT * FROM reports WHERE id = ?', [body.id]);
    return NextResponse.json(updated[0] || {});
  } catch (error) {
    console.error('PUT /api/reports error:', error);
    return NextResponse.json({ error: 'Failed to update report' }, { status: 500 });
  }
}
