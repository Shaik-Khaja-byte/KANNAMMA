import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { RowDataPacket } from 'mysql2';

// POST /api/consultations
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const sql = `
      INSERT INTO consultations (
        patient_id, patient_name, date, notes, language, voice_dictated, recommendations, follow_up_weeks
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const result = await execute(sql, [
      body.patient_id || body.patientId || null,
      body.patient_name || body.patientName || '',
      body.date || new Date().toISOString().split('T')[0],
      body.notes || '',
      body.language || 'en',
      body.voice_dictated || body.voiceDictated ? 1 : 0,
      body.recommendations || '',
      body.follow_up_weeks || body.followUpWeeks || 0,
    ]);

    const rows = await query<RowDataPacket[]>('SELECT * FROM consultations WHERE id = ?', [result.insertId]);
    return NextResponse.json(rows[0] || { id: result.insertId }, { status: 201 });
  } catch (error) {
    console.error('POST /api/consultations error:', error);
    return NextResponse.json({ error: 'Failed to create consultation' }, { status: 500 });
  }
}

// GET /api/consultations
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const patientId = searchParams.get('patient_id');

    let sql = 'SELECT * FROM consultations';
    const params: unknown[] = [];

    if (patientId) {
      sql += ' WHERE patient_id = ?';
      params.push(Number(patientId));
    }
    sql += ' ORDER BY created_at DESC';

    const consultations = await query<RowDataPacket[]>(sql, params);
    return NextResponse.json(consultations);
  } catch (error) {
    console.error('GET /api/consultations error:', error);
    return NextResponse.json({ error: 'Failed to fetch consultations' }, { status: 500 });
  }
}
