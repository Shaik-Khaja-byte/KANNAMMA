import { NextRequest, NextResponse } from 'next/server';
import { query, withTransaction } from '@/lib/mysql';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

// POST /api/prescriptions — Create prescription with medicines
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const prescId = await withTransaction(async (conn) => {
      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO prescriptions (patient_id, patient_name, date, diet_notes, doctor_signature)
         VALUES (?, ?, ?, ?, ?)`,
        [
          body.patient_id || body.patientId || null,
          body.patient_name || body.patientName || '',
          body.date || new Date().toISOString().split('T')[0],
          body.diet_notes || body.dietNotes || '',
          body.doctor_signature || body.doctorSignature || 'Dr. Shreya Roy',
        ]
      );

      const insertedId = result.insertId;
      const medicines = body.medicines || [];

      for (const med of medicines) {
        await conn.execute(
          `INSERT INTO prescription_medicines (prescription_id, name, dosage, duration, instructions)
           VALUES (?, ?, ?, ?, ?)`,
          [insertedId, med.name, med.dosage || '', med.duration || '', med.instructions || '']
        );
      }

      return insertedId;
    });

    const prescriptions = await query<RowDataPacket[]>('SELECT * FROM prescriptions WHERE id = ?', [prescId]);
    const medicines = await query<RowDataPacket[]>('SELECT * FROM prescription_medicines WHERE prescription_id = ?', [prescId]);

    return NextResponse.json({ ...prescriptions[0], medicines }, { status: 201 });
  } catch (error) {
    console.error('POST /api/prescriptions error:', error);
    return NextResponse.json({ error: 'Failed to create prescription' }, { status: 500 });
  }
}

// GET /api/prescriptions
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const patientId = searchParams.get('patient_id');

    let sql = 'SELECT * FROM prescriptions';
    const params: unknown[] = [];

    if (patientId) {
      sql += ' WHERE patient_id = ?';
      params.push(Number(patientId));
    }
    sql += ' ORDER BY created_at DESC';

    const prescriptions = await query<RowDataPacket[]>(sql, params);

    // Attach medicines to each prescription
    const result = await Promise.all(
      prescriptions.map(async (p) => {
        const meds = await query<RowDataPacket[]>(
          'SELECT * FROM prescription_medicines WHERE prescription_id = ?',
          [p.id]
        );
        return {
          ...p,
          medicines: meds,
        };
      })
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error('GET /api/prescriptions error:', error);
    return NextResponse.json({ error: 'Failed to fetch prescriptions' }, { status: 500 });
  }
}
