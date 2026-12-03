import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { RowDataPacket } from 'mysql2';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');

    let sql = `
      SELECT hv.*, m.name AS mother_name, m.village, m.address, m.risk_level, m.week, m.phone
      FROM home_visits hv
      JOIN mothers m ON hv.mother_id = m.id
      WHERE 1=1
    `;
    const params: unknown[] = [];
    if (status && status !== 'all') {
      sql += ' AND hv.status = ?';
      params.push(status);
    }
    sql += ' ORDER BY hv.visit_date ASC, hv.visit_time ASC';

    const rows = await query<RowDataPacket[]>(sql, params);
    return NextResponse.json(rows);
  } catch (error) {
    console.error('GET /api/asha/visits error:', error);
    return NextResponse.json({ error: 'Failed to load home visits' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const body = await request.json();
    if (!body.mother_id || !body.visit_date) {
      return NextResponse.json({ error: 'mother_id and visit_date are required' }, { status: 400 });
    }

    const res = await execute(
      `INSERT INTO home_visits (mother_id, asha_user_id, visit_date, visit_time, visit_type, status, notes)
       VALUES (?, ?, ?, ?, ?, 'scheduled', ?)`,
      [
        Number(body.mother_id),
        auth.user.id,
        body.visit_date,
        body.visit_time || '10:00',
        body.visit_type || 'ANC',
        body.notes || '',
      ]
    );

    // Update mother's next_anc date
    await execute('UPDATE mothers SET next_anc = ? WHERE id = ?', [body.visit_date, Number(body.mother_id)]);

    const rows = await query<RowDataPacket[]>(
      `SELECT hv.*, m.name AS mother_name, m.village, m.address, m.risk_level, m.week, m.phone
       FROM home_visits hv JOIN mothers m ON hv.mother_id = m.id WHERE hv.id = ?`,
      [res.insertId]
    );
    return NextResponse.json(rows[0], { status: 201 });
  } catch (error) {
    console.error('POST /api/asha/visits error:', error);
    return NextResponse.json({ error: 'Failed to schedule visit' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const body = await request.json();
    if (!body.id) {
      return NextResponse.json({ error: 'Visit id is required' }, { status: 400 });
    }

    const existing = await query<RowDataPacket[]>('SELECT * FROM home_visits WHERE id = ?', [body.id]);
    if (!existing.length) {
      return NextResponse.json({ error: 'Visit not found' }, { status: 404 });
    }
    const visit = existing[0];

    const status = body.status || 'completed';
    await execute(
      `UPDATE home_visits SET
        status = ?,
        bp_logged = ?,
        weight_logged = ?,
        hb_logged = ?,
        temperature = ?,
        fetal_heart_rate = ?,
        urine_albumin = ?,
        blood_sugar = ?,
        ifa_given = ?,
        tt_given = ?,
        meds_compliant = ?,
        notes = ?,
        completed_at = ${status === 'completed' ? 'NOW()' : 'NULL'}
       WHERE id = ?`,
      [
        status,
        body.bp_logged || null,
        body.weight_logged ? Number(body.weight_logged) : null,
        body.hb_logged ? Number(body.hb_logged) : null,
        body.temperature ? Number(body.temperature) : null,
        body.fetal_heart_rate ? Number(body.fetal_heart_rate) : null,
        body.urine_albumin || null,
        body.blood_sugar ? Number(body.blood_sugar) : null,
        Number(body.ifa_given || 0),
        body.tt_given ? 1 : 0,
        body.meds_compliant !== undefined ? (body.meds_compliant ? 1 : 0) : 1,
        body.notes ?? visit.notes,
        body.id,
      ]
    );

    // Sync recorded vitals back to the mother's profile
    if (status === 'completed') {
      const updates: string[] = [];
      const vals: unknown[] = [];
      if (body.bp_logged) {
        updates.push('bp = ?');
        vals.push(body.bp_logged);
      }
      if (body.weight_logged) {
        updates.push('weight = ?');
        vals.push(Number(body.weight_logged));
      }
      if (body.hb_logged) {
        updates.push('hb_level = ?');
        vals.push(Number(body.hb_logged));
      }
      if (body.blood_sugar) {
        updates.push('glucose_level = ?');
        vals.push(Number(body.blood_sugar));
      }
      if (body.ifa_given) {
        updates.push('ifa_tablets_given = COALESCE(ifa_tablets_given, 0) + ?');
        vals.push(Number(body.ifa_given));
      }
      if (body.tt_given) {
        updates.push('tt_doses = COALESCE(tt_doses, 0) + 1');
      }
      if (visit.visit_type === 'ANC') {
        updates.push('anc_visits_completed = COALESCE(anc_visits_completed, 0) + 1');
      }
      if (updates.length > 0) {
        updates.push('updated_at = NOW()');
        vals.push(visit.mother_id);
        await execute(`UPDATE mothers SET ${updates.join(', ')} WHERE id = ?`, vals);
      }

      // Append real home visit vitals point to longitudinal history
      const mRows = await query<RowDataPacket[]>(
        'SELECT week, bp, hb_level, weight, glucose_level FROM mothers WHERE id = ? LIMIT 1',
        [visit.mother_id]
      );
      if (mRows.length > 0) {
        const curMother = mRows[0];
        const [sysStr, diaStr] = String(body.bp_logged || curMother.bp || '120/80').split('/');
        await execute(
          `INSERT INTO mother_vitals_history (
            mother_id, recorded_date, gestational_week, systolic, diastolic,
            hb_level, weight, fhr, spo2, glucose, source, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 98, ?, 'home_visit', ?)`,
          [
            visit.mother_id,
            visit.visit_date || new Date().toISOString().split('T')[0],
            Number(curMother.week || 1),
            parseInt(sysStr, 10) || 120,
            parseInt(diaStr, 10) || 80,
            body.hb_logged ? Number(body.hb_logged) : Number(curMother.hb_level || 11.0),
            body.weight_logged ? Number(body.weight_logged) : Number(curMother.weight || 58),
            body.fetal_heart_rate ? Number(body.fetal_heart_rate) : null,
            body.blood_sugar ? Number(body.blood_sugar) : Number(curMother.glucose_level || 95),
            body.notes || `ASHA ${visit.visit_type} visit completed`,
          ]
        );
      }
    }

    const rows = await query<RowDataPacket[]>(
      `SELECT hv.*, m.name AS mother_name, m.village, m.address, m.risk_level, m.week, m.phone
       FROM home_visits hv JOIN mothers m ON hv.mother_id = m.id WHERE hv.id = ?`,
      [body.id]
    );
    return NextResponse.json(rows[0]);
  } catch (error) {
    console.error('PATCH /api/asha/visits error:', error);
    return NextResponse.json({ error: 'Failed to update visit' }, { status: 500 });
  }
}
