import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { recomputeAndPersistMotherClinical } from '@/lib/recomputeMotherClinical';
import { RowDataPacket } from 'mysql2';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const motherId = request.nextUrl.searchParams.get('mother_id');
    let sql = `
      SELECT ac.*, m.name AS mother_name, m.village
      FROM anc_checkups ac
      JOIN mothers m ON ac.mother_id = m.id
    `;
    const params: unknown[] = [];
    if (motherId) {
      sql += ' WHERE ac.mother_id = ?';
      params.push(Number(motherId));
    }
    sql += ' ORDER BY ac.visit_number DESC, ac.checkup_date DESC, ac.id DESC';
    const rows = await query<RowDataPacket[]>(sql, params);
    return NextResponse.json({ checkups: rows });
  } catch (error) {
    console.error('GET /api/anc/checkups error:', error);
    return NextResponse.json({ error: 'Failed to load ANC checkups' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const motherId = Number(body.mother_id);
    if (!motherId) {
      return NextResponse.json({ error: 'mother_id is required' }, { status: 400 });
    }

    const mRows = await query<RowDataPacket[]>('SELECT * FROM mothers WHERE id = ? LIMIT 1', [motherId]);
    if (!mRows.length) {
      return NextResponse.json({ error: 'Mother not found' }, { status: 404 });
    }
    const mother = mRows[0];

    const countRows = await query<(RowDataPacket & { cnt: number })[]>(
      'SELECT COUNT(*) AS cnt FROM anc_checkups WHERE mother_id = ?',
      [motherId]
    );
    const existingCount = Number(countRows[0]?.cnt || 0);
    const visitNumber = Number(body.visit_number || existingCount + 1);
    const gaWeek = Number(body.gestational_week || mother.week || 12);

    const defaultStage =
      visitNumber === 1
        ? 'ANC-1 (<=12 wks)'
        : visitNumber === 2
        ? 'ANC-2 (14-26 wks)'
        : visitNumber === 3
        ? 'ANC-3 (28-34 wks)'
        : visitNumber === 4
        ? 'ANC-4 (36-40 wks)'
        : 'Follow-up / PMSMA';

    const visitStage = body.visit_stage || defaultStage;
    const checkupDate = body.checkup_date || new Date().toISOString().split('T')[0];

    const weightKg =
      body.weight_kg != null && body.weight_kg !== ''
        ? Number(body.weight_kg)
        : Number(mother.weight || 56);
    const heightCm =
      body.height_cm != null && body.height_cm !== ''
        ? Number(body.height_cm)
        : Number(mother.height_cm || 155);
    const bmi =
      weightKg > 0 && heightCm > 0
        ? Number((weightKg / ((heightCm / 100) * (heightCm / 100))).toFixed(1))
        : null;

    const bpSys = Number(body.bp_systolic || 120);
    const bpDia = Number(body.bp_diastolic || 80);
    const hb =
      body.hb_level != null && body.hb_level !== ''
        ? Number(body.hb_level)
        : Number(mother.hb_level || 11.0);
    const glucose =
      body.blood_glucose != null && body.blood_glucose !== ''
        ? Number(body.blood_glucose)
        : Number(mother.glucose_level || 95);
    const fhr =
      body.fetal_heart_rate != null && body.fetal_heart_rate !== ''
        ? Number(body.fetal_heart_rate)
        : null;
    const sfh =
      body.fundal_height_cm != null && body.fundal_height_cm !== ''
        ? Number(body.fundal_height_cm)
        : null;
    const pedalEdema = Boolean(body.pedal_edema);
    const urineProtein = body.urine_protein || 'Negative';
    const urineSugar = body.urine_sugar || 'Negative';
    const fetalMovements = body.fetal_movements || 'Active';
    const hivStatus = body.hiv_status || mother.hiv_status || 'Pending';
    const vdrlStatus = body.vdrl_status || mother.vdrl_status || 'Pending';
    const hbsagStatus = body.hbsag_status || mother.hbsag_status || 'Pending';
    const tdDose = body.td_dose_given || 'None';
    const ifaGiven = Number(body.ifa_tablets_given || 0);
    const calciumGiven = Number(body.calcium_tablets_given || 0);

    // Automatic clinical High-Risk evaluation
    const reasons: string[] = [];
    let riskScore = 15;
    if (bpSys >= 140 || bpDia >= 90) {
      reasons.push(`Hypertension / PIH alert (BP ${bpSys}/${bpDia} mmHg)`);
      riskScore += 42;
    } else if (bpSys >= 130 || bpDia >= 85) {
      reasons.push(`Borderline BP (${bpSys}/${bpDia} mmHg)`);
      riskScore += 20;
    }
    if (urineProtein === '+1' || urineProtein === '+2' || urineProtein === '+3') {
      reasons.push(`Proteinuria (${urineProtein}) — pre-eclampsia risk`);
      riskScore += 30;
    }
    if (pedalEdema && bpSys >= 130) {
      reasons.push('Pedal edema with elevated BP');
      riskScore += 20;
    } else if (pedalEdema) {
      reasons.push('Pedal edema observed');
      riskScore += 10;
    }
    if (hb < 7.0) {
      reasons.push(`Severe Anemia (Hb ${hb} g/dL)`);
      riskScore += 45;
    } else if (hb < 10.0) {
      reasons.push(`Moderate Anemia (Hb ${hb} g/dL)`);
      riskScore += 25;
    } else if (hb < 11.0) {
      reasons.push(`Mild Anemia (Hb ${hb} g/dL)`);
      riskScore += 12;
    }
    if (glucose >= 140 || urineSugar === '+1' || urineSugar === '+2') {
      reasons.push(`GDM screening flag (Glucose ${glucose} mg/dL, Urine sugar ${urineSugar})`);
      riskScore += 28;
    }
    if (fetalMovements === 'Reduced' || fetalMovements === 'Absent') {
      reasons.push(`Fetal movements ${fetalMovements.toLowerCase()} — urgent NST/OB review`);
      riskScore += 35;
    }
    if (fhr != null && (fhr < 110 || fhr > 160)) {
      reasons.push(`Abnormal Fetal Heart Rate (${fhr} bpm)`);
      riskScore += 35;
    }
    if (hivStatus === 'Reactive' || vdrlStatus === 'Reactive' || hbsagStatus === 'Positive') {
      reasons.push('Infectious screening positive — specialist protocol required');
      riskScore += 35;
    }

    riskScore = Math.min(98, riskScore);
    const highRiskDetected = reasons.length > 0 && riskScore >= 38;
    const computedRiskLevel: 'red' | 'yellow' | 'green' =
      riskScore >= 65 ? 'red' : riskScore >= 35 ? 'yellow' : 'green';

    const dangerSigns: string[] = Array.isArray(body.danger_signs)
      ? body.danger_signs
      : [];
    const symptomNotes = String(body.symptom_notes || body.notes || '').trim();

    const insertRes = await execute(
      `INSERT INTO anc_checkups (
        mother_id, visit_number, visit_stage, checkup_date, gestational_week, mcp_card_issued,
        weight_kg, height_cm, bmi, bp_systolic, bp_diastolic, pallor, pedal_edema,
        fundal_height_cm, fetal_heart_rate, fetal_movements, hb_level, urine_protein, urine_sugar,
        blood_glucose, blood_group_rh, hiv_status, vdrl_status, hbsag_status,
        td_dose_given, ifa_tablets_given, calcium_tablets_given, danger_signs_counseled,
        birth_plan_ready, high_risk_detected, high_risk_reasons, recorded_by, notes, next_anc_date,
        danger_signs, symptom_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        motherId,
        visitNumber,
        visitStage,
        checkupDate,
        gaWeek,
        body.mcp_card_issued !== undefined ? (body.mcp_card_issued ? 1 : 0) : 1,
        weightKg,
        heightCm,
        bmi,
        bpSys,
        bpDia,
        body.pallor || (hb < 10 ? 'Moderate' : hb < 11 ? 'Mild' : 'None'),
        pedalEdema ? 1 : 0,
        sfh,
        fhr,
        fetalMovements,
        hb,
        urineProtein,
        urineSugar,
        glucose,
        body.blood_group_rh || mother.blood_group || 'O+',
        hivStatus,
        vdrlStatus,
        hbsagStatus,
        tdDose,
        ifaGiven,
        calciumGiven,
        body.danger_signs_counseled !== undefined ? (body.danger_signs_counseled ? 1 : 0) : 1,
        body.birth_plan_ready ? 1 : 0,
        highRiskDetected ? 1 : 0,
        reasons.join(' • '),
        body.recorded_by || 'ANC Clinic Coordinator',
        body.notes || '',
        body.next_anc_date || null,
        JSON.stringify(dangerSigns),
        symptomNotes,
      ]
    );

    const newCompletedCount = Math.max(Number(mother.anc_visits_completed || 0) + 1, existingCount + 1);
    const bpStr = `${bpSys}/${bpDia}`;
    const aiSummary =
      reasons.length > 0
        ? `${reasons.join(' • ')} (ANC Visit ${visitNumber}).`
        : `ANC Visit ${visitNumber} completed cleanly (BP ${bpStr}, Hb ${hb} g/dL).`;

    await execute(
      `UPDATE mothers SET
        week = ?,
        bp = ?,
        hb_level = ?,
        weight = ?,
        height_cm = ?,
        glucose_level = ?,
        blood_group = ?,
        hiv_status = ?,
        vdrl_status = ?,
        hbsag_status = ?,
        mcp_card_number = COALESCE(mcp_card_number, CONCAT('MCP-', LPAD(id, 5, '0'))),
        anc_visits_completed = ?,
        ifa_tablets_given = COALESCE(ifa_tablets_given, 0) + ?,
        tt_doses = COALESCE(tt_doses, 0) + ?,
        next_anc = COALESCE(NULLIF(?, ''), next_anc),
        danger_signs = ?,
        symptom_notes = COALESCE(NULLIF(?, ''), symptom_notes),
        labs_pending = 0,
        risk_level = ?,
        risk_score = ?,
        ai_risk_explanation = ?,
        updated_at = NOW()
      WHERE id = ?`,
      [
        gaWeek,
        bpStr,
        hb,
        weightKg,
        heightCm,
        glucose,
        body.blood_group_rh || mother.blood_group || 'O+',
        hivStatus,
        vdrlStatus,
        hbsagStatus,
        newCompletedCount,
        ifaGiven,
        tdDose !== 'None' ? 1 : 0,
        body.next_anc_date || '',
        JSON.stringify(dangerSigns),
        symptomNotes,
        computedRiskLevel,
        riskScore,
        aiSummary,
        motherId,
      ]
    );

    await execute(
      `INSERT INTO mother_vitals_history (
        mother_id, recorded_date, gestational_week, systolic, diastolic,
        hb_level, weight, fhr, spo2, glucose, source, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 98, ?, 'consultation', ?)`,
      [
        motherId,
        checkupDate,
        gaWeek,
        bpSys,
        bpDia,
        hb,
        weightKg,
        fhr,
        glucose,
        `${visitStage}: ${body.notes || aiSummary}`,
      ]
    );

    // Recompute longitudinal velocity + Medical Textbook RAG with previous trajectory
    try {
      await recomputeAndPersistMotherClinical(motherId, {
        excludeLatestVitalId: true,
        bpSystolic: bpSys,
        bpDiastolic: bpDia,
        hbLevel: hb,
        weightKg,
        glucoseLevel: glucose,
        urineProtein,
        urineSugar,
        pedalEdema,
        fetalMovements,
        fetalHeartRate: fhr,
        hivStatus,
        vdrlStatus,
        hbsagStatus,
        dangerSigns,
        symptomNotes,
      });
    } catch (ragErr) {
      console.warn('ANC checkup RAG recompute warning:', ragErr);
    }

    if (body.appointment_id) {
      await execute("UPDATE appointments SET status = 'completed' WHERE id = ?", [Number(body.appointment_id)]);
    }

    const created = await query<RowDataPacket[]>('SELECT * FROM anc_checkups WHERE id = ?', [
      insertRes.insertId,
    ]);
    return NextResponse.json(
      {
        checkup: created[0],
        anc_visits_completed: newCompletedCount,
        risk_level: computedRiskLevel,
        risk_reasons: reasons,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/anc/checkups error:', error);
    return NextResponse.json({ error: 'Failed to record ANC checkup' }, { status: 500 });
  }
}
