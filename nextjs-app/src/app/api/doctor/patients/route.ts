import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { recomputeAndPersistMotherClinical } from '@/lib/recomputeMotherClinical';
import { RowDataPacket } from 'mysql2';

export const dynamic = 'force-dynamic';

async function resolveDoctorId(userId: number, userName: string): Promise<number | null> {
  const rows = await query<RowDataPacket[]>(
    'SELECT id FROM doctors WHERE user_id = ? OR LOWER(name) = LOWER(?) LIMIT 1',
    [userId, userName]
  );
  return rows.length > 0 ? Number(rows[0].id) : null;
}

// GET /api/doctor/patients — Strictly isolated to the logged-in doctor's appointed mothers
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request, ['doctor', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const doctorId = await resolveDoctorId(auth.user.id, auth.user.name);

    // Strict isolation: if no doctor profile exists for a doctor account, return empty list
    if (!doctorId && auth.user.role !== 'admin') {
      return NextResponse.json({ patients: [], doctorId: null });
    }

    let sql = `
      SELECT
        da.id AS assignment_id,
        da.doctor_id,
        da.mother_id,
        da.asha_name,
        da.hospital_name AS referral_hospital,
        da.distance_km,
        da.urgency,
        da.referral_notes,
        da.consultation_status,
        da.doctor_remarks,
        da.appointed_at,
        da.updated_at AS assignment_updated_at,
        m.name,
        m.age,
        m.week,
        m.husband_name,
        m.phone,
        m.address,
        m.village,
        m.district,
        m.latitude,
        m.longitude,
        m.blood_group,
        m.hb_level,
        m.bp,
        m.weight,
        m.glucose_level,
        m.gravida,
        m.parity,
        m.lmp,
        m.edd,
        m.existing_conditions,
        m.risk_level,
        m.risk_score,
        m.ai_risk_explanation,
        m.doctor_notes,
        m.ifa_tablets_given,
        m.tt_doses,
        m.anc_visits_completed,
        m.next_anc,
        m.is_preseeded,
        m.danger_signs,
        m.symptom_notes,
        m.previous_complications,
        m.ifa_adherence,
        m.labs_pending,
        m.risk_breakdown_json,
        m.rag_assessment_json
      FROM doctor_assignments da
      JOIN mothers m ON da.mother_id = m.id
    `;
    const params: unknown[] = [];

    if (doctorId) {
      sql += ' WHERE da.doctor_id = ?';
      params.push(doctorId);
    }

    sql += ` ORDER BY FIELD(da.urgency, 'critical', 'high', 'moderate', 'routine'), m.risk_score DESC, da.appointed_at DESC`;

    const assignments = await query<RowDataPacket[]>(sql, params);

    // Fetch visit history and longitudinal vitals history only for these isolated mother IDs
    const motherIds = assignments.map((a) => Number(a.mother_id));
    const visitsByMother = new Map<number, RowDataPacket[]>();
    const vitalsByMother = new Map<number, RowDataPacket[]>();

    if (motherIds.length > 0) {
      const placeholders = motherIds.map(() => '?').join(',');
      const [visits, vitals] = await Promise.all([
        query<RowDataPacket[]>(
          `SELECT * FROM home_visits WHERE mother_id IN (${placeholders}) ORDER BY visit_date DESC, id DESC`,
          motherIds
        ),
        query<RowDataPacket[]>(
          `SELECT * FROM mother_vitals_history WHERE mother_id IN (${placeholders}) ORDER BY gestational_week ASC, recorded_date ASC, id ASC`,
          motherIds
        ),
      ]);
      for (const v of visits) {
        const list = visitsByMother.get(Number(v.mother_id)) || [];
        list.push(v);
        visitsByMother.set(Number(v.mother_id), list);
      }
      for (const vt of vitals) {
        const list = vitalsByMother.get(Number(vt.mother_id)) || [];
        list.push(vt);
        vitalsByMother.set(Number(vt.mother_id), list);
      }
    }

    for (const a of assignments) {
      if (!a.rag_assessment_json || !a.risk_breakdown_json) {
        try {
          const recomputed = await recomputeAndPersistMotherClinical(Number(a.mother_id));
          if (recomputed) {
            a.risk_level = recomputed.riskResult.riskLevel;
            a.risk_score = recomputed.riskResult.riskScore;
            a.ai_risk_explanation = recomputed.riskResult.explanation;
            a.risk_breakdown_json = JSON.stringify(recomputed.riskResult);
            a.rag_assessment_json = JSON.stringify(recomputed.ragAssessment);
          }
        } catch {
          // Non-blocking fallback
        }
      }
    }

    const patients = assignments.map((row) => ({
      ...row,
      visits: visitsByMother.get(Number(row.mother_id)) || [],
      vitalsHistory: vitalsByMother.get(Number(row.mother_id)) || [],
    }));

    return NextResponse.json({ patients, doctorId });
  } catch (error) {
    console.error('GET /api/doctor/patients error:', error);
    return NextResponse.json({ error: 'Failed to load assigned patients' }, { status: 500 });
  }
}

// PATCH /api/doctor/patients — Update consultation status & clinical remarks (with ownership check)
export async function PATCH(request: NextRequest) {
  const auth = await requireAuth(request, ['doctor', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const body = await request.json();
    const assignmentId = Number(body.assignment_id);
    if (!assignmentId) {
      return NextResponse.json({ error: 'assignment_id is required' }, { status: 400 });
    }

    const doctorId = await resolveDoctorId(auth.user.id, auth.user.name);
    const existing = await query<RowDataPacket[]>(
      'SELECT * FROM doctor_assignments WHERE id = ? LIMIT 1',
      [assignmentId]
    );

    if (!existing.length) {
      return NextResponse.json({ error: 'Assignment not found' }, { status: 404 });
    }

    // Strict ownership enforcement: a doctor can only update their own assigned mothers
    if (auth.user.role !== 'admin' && Number(existing[0].doctor_id) !== doctorId) {
      return NextResponse.json({ error: 'Forbidden: patient is not assigned to you' }, { status: 403 });
    }

    const validStatuses = ['pending', 'in_review', 'scheduled', 'completed', 'admitted'];
    const nextStatus = validStatuses.includes(body.consultation_status)
      ? body.consultation_status
      : existing[0].consultation_status;

    const nextRemarks =
      body.doctor_remarks !== undefined ? String(body.doctor_remarks) : existing[0].doctor_remarks;

    await execute(
      `UPDATE doctor_assignments
       SET consultation_status = ?, doctor_remarks = ?, updated_at = NOW()
       WHERE id = ?`,
      [nextStatus, nextRemarks, assignmentId]
    );

    if (body.doctor_remarks !== undefined) {
      await execute('UPDATE mothers SET doctor_notes = ?, updated_at = NOW() WHERE id = ?', [
        nextRemarks,
        existing[0].mother_id,
      ]);
    }

    // Optional new longitudinal clinical vitals logged during consultation
    if (body.bp || body.hb_level != null || body.weight != null || body.fhr != null || body.glucose != null) {
      const mRows = await query<RowDataPacket[]>(
        'SELECT week, bp, hb_level, weight, glucose_level FROM mothers WHERE id = ? LIMIT 1',
        [existing[0].mother_id]
      );
      if (mRows.length > 0) {
        const cur = mRows[0];
        const bpStr = body.bp || cur.bp || '120/80';
        const [sysStr, diaStr] = String(bpStr).split('/');
        const sys = parseInt(sysStr, 10) || 120;
        const dia = parseInt(diaStr, 10) || 80;
        const hb = body.hb_level != null ? Number(body.hb_level) : Number(cur.hb_level || 11.0);
        const wt = body.weight != null ? Number(body.weight) : Number(cur.weight || 58);
        const glu = body.glucose != null ? Number(body.glucose) : Number(cur.glucose_level || 95);
        const wk = body.gestational_week != null ? Number(body.gestational_week) : Number(cur.week || 1);

        await execute(
          `UPDATE mothers SET bp = ?, hb_level = ?, weight = ?, glucose_level = ?, week = ?, updated_at = NOW() WHERE id = ?`,
          [bpStr, hb, wt, glu, wk, existing[0].mother_id]
        );

        await execute(
          `INSERT INTO mother_vitals_history (
            mother_id, recorded_date, gestational_week, systolic, diastolic,
            hb_level, weight, fhr, spo2, glucose, source, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 98, ?, 'consultation', ?)`,
          [
            existing[0].mother_id,
            new Date().toISOString().split('T')[0],
            wk,
            sys,
            dia,
            hb,
            wt,
            body.fhr != null ? Number(body.fhr) : null,
            glu,
            nextRemarks || 'Doctor consultation vitals recorded',
          ]
        );
      }
    }

    return NextResponse.json({
      ok: true,
      assignment_id: assignmentId,
      consultation_status: nextStatus,
      doctor_remarks: nextRemarks,
    });
  } catch (error) {
    console.error('PATCH /api/doctor/patients error:', error);
    return NextResponse.json({ error: 'Failed to update consultation status' }, { status: 500 });
  }
}
