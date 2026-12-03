import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { RowDataPacket } from 'mysql2';

// POST /api/appointments — Create a new appointment
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const sql = `
      INSERT INTO appointments (
        mother_id, mother_name, date, time, type, assigned_doctor,
        assigned_asha_id, status, location, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const result = await execute(sql, [
      body.mother_id || body.motherId || null,
      body.mother_name || body.motherName,
      body.date,
      body.time,
      body.type,
      body.assigned_doctor || body.assignedDoctor || '',
      body.assigned_asha_id || body.assignedAshaId || '',
      body.status || 'scheduled',
      body.location || '',
      body.notes || '',
    ]);

    const newApt = await query<RowDataPacket[]>('SELECT * FROM appointments WHERE id = ?', [result.insertId]);
    return NextResponse.json(newApt[0] || { id: result.insertId }, { status: 201 });
  } catch (error) {
    console.error('POST /api/appointments error:', error);
    return NextResponse.json({ error: 'Failed to create appointment' }, { status: 500 });
  }
}

// GET /api/appointments
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const motherId = searchParams.get('mother_id');

    let sql = 'SELECT * FROM appointments WHERE 1=1';
    const params: (string | number)[] = [];

    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }
    if (motherId) {
      sql += ' AND mother_id = ?';
      params.push(Number(motherId));
    }

    sql += ' ORDER BY date ASC, time ASC';
    const appointments = await query<RowDataPacket[]>(sql, params);
    return NextResponse.json(appointments);
  } catch (error) {
    console.error('GET /api/appointments error:', error);
    return NextResponse.json({ error: 'Failed to fetch appointments' }, { status: 500 });
  }
}

// PUT /api/appointments — Update appointment status
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.id) {
      return NextResponse.json({ error: 'Appointment ID required' }, { status: 400 });
    }

    const fields: string[] = [];
    const values: unknown[] = [];

    if (body.status !== undefined) { fields.push('status = ?'); values.push(body.status); }
    if (body.notes !== undefined) { fields.push('notes = ?'); values.push(body.notes); }
    if (body.date !== undefined) { fields.push('date = ?'); values.push(body.date); }
    if (body.time !== undefined) { fields.push('time = ?'); values.push(body.time); }
    if (body.assigned_doctor !== undefined) { fields.push('assigned_doctor = ?'); values.push(body.assigned_doctor); }
    if (body.assigned_asha_id !== undefined) { fields.push('assigned_asha_id = ?'); values.push(body.assigned_asha_id); }

    if (fields.length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    values.push(body.id);
    await execute(`UPDATE appointments SET ${fields.join(', ')} WHERE id = ?`, values);
    const updated = await query<RowDataPacket[]>('SELECT * FROM appointments WHERE id = ?', [body.id]);
    return NextResponse.json(updated[0] || {});
  } catch (error) {
    console.error('PUT /api/appointments error:', error);
    return NextResponse.json({ error: 'Failed to update appointment' }, { status: 500 });
  }
}
