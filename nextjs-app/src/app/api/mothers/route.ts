import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { getSessionTokenFromRequest, validateSessionToken } from '@/lib/auth';
import { discoverAndStoreNearbyHospitals } from '@/lib/hospitalDiscovery';
import { recomputeAndPersistMotherClinical } from '@/lib/recomputeMotherClinical';
import { RowDataPacket } from 'mysql2';

function computeEdd(lmp?: string | null): string | null {
  if (!lmp) return null;
  const parsed = new Date(lmp);
  if (isNaN(parsed.getTime())) return null;
  parsed.setDate(parsed.getDate() + 280);
  return parsed.toISOString().split('T')[0];
}

function computeClinicalRisk(body: Record<string, unknown>): {
  riskLevel: 'green' | 'yellow' | 'red';
  riskScore: number;
  explanation: string;
} {
  const explicit = (body.risk_level || body.riskLevel) as 'green' | 'yellow' | 'red' | undefined;
  const bpStr = String(body.bp || '120/80');
  const [sysStr, diaStr] = bpStr.split('/');
  const systolic = parseInt(sysStr, 10) || 120;
  const diastolic = parseInt(diaStr, 10) || 80;
  const hb = Number(body.hb_level ?? body.hbLevel ?? 11.2);
  const age = Number(body.age ?? 25);
  const glucose = Number(body.glucose_level ?? body.glucoseLevel ?? 95);
  const conditions = String(body.existing_conditions || body.existingConditions || '').toLowerCase();

  const reasons: string[] = [];
  let score = 12;

  if (systolic >= 140 || diastolic >= 90) {
    reasons.push(`Elevated BP (${bpStr})`);
    score += 40;
  } else if (systolic >= 130 || diastolic >= 85) {
    reasons.push(`Borderline BP (${bpStr})`);
    score += 20;
  }

  if (hb < 7.0) {
    reasons.push(`Severe Anemia (Hb ${hb} g/dL)`);
    score += 45;
  } else if (hb < 10.0) {
    reasons.push(`Moderate Anemia (Hb ${hb} g/dL)`);
    score += 25;
  } else if (hb < 11.0) {
    reasons.push(`Mild Anemia (Hb ${hb} g/dL)`);
    score += 12;
  }

  if (glucose >= 140) {
    reasons.push(`Elevated Blood Sugar (${glucose} mg/dL)`);
    score += 25;
  }
  if (age < 19 || age > 35) {
    reasons.push(`Maternal age risk (${age} yrs)`);
    score += 15;
  }
  if (conditions && conditions !== 'none' && conditions !== 'normal') {
    reasons.push(`History: ${body.existing_conditions || body.existingConditions}`);
    score += 20;
  }

  score = Math.min(98, score);
  const computedLevel: 'green' | 'yellow' | 'red' =
    explicit || (score >= 65 ? 'red' : score >= 35 ? 'yellow' : 'green');

  const explanation =
    reasons.length > 0
      ? `${reasons.join(' • ')}. Follow RMNCH+A ANC protocol.`
      : 'Normal ANC parameters. Continue IFA, TT schedule, and routine home visits.';

  return { riskLevel: computedLevel, riskScore: score, explanation };
}

// POST /api/mothers — Register a new mother
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body.name || !body.age) {
      return NextResponse.json({ error: 'Name and age are required' }, { status: 400 });
    }

    // Attach authenticated ASHA worker if logged in
    let authAshaId = body.assigned_asha_id || '';
    let authAshaName = body.assigned_asha_name || '';
    const token = await getSessionTokenFromRequest(request);
    if (token) {
      const user = await validateSessionToken(token);
      if (user) {
        authAshaId = authAshaId || user.worker_id || String(user.id);
        authAshaName = authAshaName || user.name;
      }
    }

    const { riskLevel, riskScore, explanation } = computeClinicalRisk(body);
    const edd = body.edd || computeEdd(body.lmp) || '';
    const lat = body.latitude !== undefined && body.latitude !== null && body.latitude !== ''
      ? Number(body.latitude)
      : null;
    const lng = body.longitude !== undefined && body.longitude !== null && body.longitude !== ''
      ? Number(body.longitude)
      : null;

    const dangerSigns: string[] = Array.isArray(body.danger_signs)
      ? body.danger_signs
      : Array.isArray(body.dangerSigns)
      ? body.dangerSigns
      : [];
    const symptomNotes = String(body.symptom_notes || body.symptomNotes || '').trim();
    const previousComplications = String(
      body.previous_complications || body.previousComplications || 'None'
    ).trim();
    const ifaAdherence = String(
      body.ifa_adherence || body.ifaAdherence || 'Taking regularly'
    ).trim();
    const labsPending = Boolean(body.labs_pending ?? body.labsPending);
    const hbVal = labsPending
      ? null
      : body.hb_level !== undefined && body.hb_level !== null && body.hb_level !== ''
      ? Number(body.hb_level)
      : body.hbLevel !== undefined && body.hbLevel !== null && body.hbLevel !== ''
      ? Number(body.hbLevel)
      : 11.0;
    const glucoseVal = labsPending
      ? null
      : body.glucose_level !== undefined && body.glucose_level !== null && body.glucose_level !== ''
      ? Number(body.glucose_level)
      : body.glucoseLevel !== undefined && body.glucoseLevel !== null && body.glucoseLevel !== ''
      ? Number(body.glucoseLevel)
      : 92;

    const sql = `
      INSERT INTO mothers (
        name, age, husband_name, phone, alt_phone, address, village, sub_center, hamlet, district,
        latitude, longitude, aadhaar, week, gravida, parity, lmp, edd, existing_conditions,
        risk_level, risk_score, blood_group, hb_level, bp, weight, glucose_level, diabetes,
        allergies, prescriptions_text, emergency_contact, nearest_hospital, assigned_doctor,
        assigned_asha_name, assigned_asha_id, transport_available, next_anc,
        ifa_tablets_given, tt_doses, anc_visits_completed, ai_risk_explanation, compliance_rate,
        danger_signs, symptom_notes, previous_complications, ifa_adherence, labs_pending
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      String(body.name).trim(),
      Number(body.age),
      body.husband_name || body.husbandName || null,
      body.phone || null,
      body.alt_phone || body.altPhone || '',
      body.address || '',
      body.village || '',
      body.sub_center || body.subCenter || '',
      body.hamlet || '',
      body.district || 'Bengaluru Rural',
      lat,
      lng,
      body.aadhaar || '',
      body.week ? Number(body.week) : null,
      Number(body.gravida ?? 1),
      Number(body.parity ?? 0),
      body.lmp || '',
      edd,
      body.existing_conditions || body.existingConditions || 'None',
      riskLevel,
      riskScore,
      body.blood_group || body.bloodGroup || 'O+',
      hbVal,
      body.bp || '120/80',
      Number(body.weight ?? 58),
      glucoseVal,
      body.diabetes || 'No',
      body.allergies || 'None',
      body.prescriptions_text || body.prescriptions || '',
      body.emergency_contact || body.emergencyContact || '',
      body.nearest_hospital || body.nearestHospital || '',
      body.assigned_doctor || body.assignedDoctor || '',
      authAshaName,
      authAshaId,
      body.transport_available !== undefined
        ? (body.transport_available ? 1 : 0)
        : (body.transportAvailable !== undefined ? (body.transportAvailable ? 1 : 0) : 1),
      body.next_anc || body.nextANC || '',
      Number(body.ifa_tablets_given ?? body.ifaTabletsGiven ?? 0),
      Number(body.tt_doses ?? body.ttDoses ?? 0),
      Number(body.anc_visits_completed ?? body.ancVisitsCompleted ?? 0),
      body.ai_risk_explanation || explanation,
      Number(body.compliance_rate ?? body.complianceRate ?? 100),
      JSON.stringify(dangerSigns),
      symptomNotes,
      previousComplications,
      ifaAdherence,
      labsPending ? 1 : 0,
    ];

    const result = await execute(sql, params);
    const motherId = result.insertId;

    // Record initial baseline clinical point (no fabricated historical progression)
    const [sysStr, diaStr] = String(body.bp || '120/80').split('/');
    const baselineSys = parseInt(sysStr, 10) || 120;
    const baselineDia = parseInt(diaStr, 10) || 80;
    const baselineWeek = Number(body.week || 1);
    const todayStr = new Date().toISOString().split('T')[0];
    await execute(
      `INSERT INTO mother_vitals_history (
        mother_id, recorded_date, gestational_week, systolic, diastolic,
        hb_level, weight, fhr, spo2, glucose, source, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 98, ?, 'baseline', 'Initial registration baseline')`,
      [
        motherId,
        todayStr,
        baselineWeek,
        baselineSys,
        baselineDia,
        hbVal,
        Number(body.weight ?? 58),
        glucoseVal,
      ]
    );

    // Run Hybrid Clinical Risk + Medical Textbook RAG immediately
    try {
      await recomputeAndPersistMotherClinical(motherId);
    } catch (ragErr) {
      console.warn('Initial clinical RAG computation warning:', ragErr);
    }

    let nearbyHospitals: unknown[] = [];
    if (lat != null && lng != null && !isNaN(lat) && !isNaN(lng)) {
      try {
        nearbyHospitals = await discoverAndStoreNearbyHospitals(motherId, lat, lng);
      } catch (err) {
        console.warn('Nearby hospital discovery failed during mother creation:', err);
      }
    }

    const rows = await query<RowDataPacket[]>('SELECT * FROM mothers WHERE id = ?', [motherId]);
    const created = rows[0] || { id: motherId };

    return NextResponse.json({ ...created, nearby_hospitals: nearbyHospitals }, { status: 201 });
  } catch (error) {
    console.error('POST /api/mothers error:', error);
    return NextResponse.json({ error: 'Failed to register mother' }, { status: 500 });
  }
}

// GET /api/mothers — List all mothers
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const risk = searchParams.get('risk');
    const village = searchParams.get('village');
    const search = searchParams.get('search');

    let sql = 'SELECT * FROM mothers WHERE 1=1';
    const params: string[] = [];

    if (risk) {
      sql += ' AND risk_level = ?';
      params.push(risk);
    }
    if (village) {
      sql += ' AND village = ?';
      params.push(village);
    }
    if (search) {
      sql += ' AND (name LIKE ? OR village LIKE ? OR assigned_asha_name LIKE ? OR address LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s, s);
    }

    sql += ' ORDER BY risk_score DESC, created_at DESC';

    const mothers = await query<RowDataPacket[]>(sql, params);
    return NextResponse.json(mothers);
  } catch (error) {
    console.error('GET /api/mothers error:', error);
    return NextResponse.json({ error: 'Failed to fetch mothers' }, { status: 500 });
  }
}
