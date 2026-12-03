import { query, execute } from '@/lib/mysql';
import {
  evaluateHybridClinicalRisk,
  HybridRiskResult,
  VitalsPoint,
} from '@/lib/clinicalRiskEngine';
import {
  runObstetricTextbookRag,
  ObstetricRagAssessment,
} from '@/lib/obstetricRag';
import { RowDataPacket } from 'mysql2';

function parseDangerSigns(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * Loads full longitudinal vitals, missed ANC visits, symptoms, and labs for a mother,
 * runs the Hybrid Longitudinal Risk Engine + Medical Textbook RAG, and persists both JSON results.
 */
export async function recomputeAndPersistMotherClinical(
  motherId: number,
  overrides?: {
    bpSystolic?: number;
    bpDiastolic?: number;
    hbLevel?: number | null;
    weightKg?: number | null;
    glucoseLevel?: number | null;
    urineProtein?: string | null;
    urineSugar?: string | null;
    pedalEdema?: boolean;
    fetalMovements?: string | null;
    fetalHeartRate?: number | null;
    hivStatus?: string | null;
    vdrlStatus?: string | null;
    hbsagStatus?: string | null;
    dangerSigns?: string[];
    symptomNotes?: string | null;
    doctorNotes?: string | null;
    excludeLatestVitalId?: boolean;
  }
): Promise<{ riskResult: HybridRiskResult; ragAssessment: ObstetricRagAssessment } | null> {
  const [motherRows, vitalsRows, overdueRows, latestAncRows] = await Promise.all([
    query<RowDataPacket[]>('SELECT * FROM mothers WHERE id = ? LIMIT 1', [motherId]),
    query<RowDataPacket[]>(
      'SELECT * FROM mother_vitals_history WHERE mother_id = ? ORDER BY gestational_week ASC, recorded_date ASC, id ASC',
      [motherId]
    ),
    query<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM appointments WHERE mother_id = ? AND (status = 'overdue' OR (status = 'scheduled' AND date < CURDATE()))",
      [motherId]
    ),
    query<RowDataPacket[]>(
      'SELECT * FROM anc_checkups WHERE mother_id = ? ORDER BY checkup_date DESC, id DESC LIMIT 1',
      [motherId]
    ),
  ]);

  if (motherRows.length === 0) return null;
  const m = motherRows[0];
  const latestAnc = latestAncRows[0] || null;

  const [mSys, mDia] = String(m.bp || '120/80').split('/').map(Number);
  const bpSys = overrides?.bpSystolic ?? (mSys || 120);
  const bpDia = overrides?.bpDiastolic ?? (mDia || 80);
  const hbLevel =
    overrides?.hbLevel !== undefined
      ? overrides.hbLevel
      : m.hb_level !== null && m.hb_level !== undefined
      ? Number(m.hb_level)
      : null;
  const weightKg =
    overrides?.weightKg !== undefined
      ? overrides.weightKg
      : m.weight !== null && m.weight !== undefined
      ? Number(m.weight)
      : null;
  const glucoseLevel =
    overrides?.glucoseLevel !== undefined
      ? overrides.glucoseLevel
      : m.glucose_level !== null && m.glucose_level !== undefined
      ? Number(m.glucose_level)
      : null;

  const dangerSigns = overrides?.dangerSigns ?? parseDangerSigns(m.danger_signs);
  const symptomNotes =
    overrides?.symptomNotes !== undefined ? overrides.symptomNotes : m.symptom_notes || null;
  const doctorNotes =
    overrides?.doctorNotes !== undefined ? overrides.doctorNotes : m.doctor_notes || null;

  const missedAncCount = Number(overdueRows[0]?.cnt || 0);

  let historyList: VitalsPoint[] = vitalsRows.map((v) => ({
    gestational_week: Number(v.gestational_week || 1),
    recorded_date: String(v.recorded_date || ''),
    systolic: Number(v.systolic || 120),
    diastolic: Number(v.diastolic || 80),
    hb_level: v.hb_level !== null && v.hb_level !== undefined ? Number(v.hb_level) : null,
    weight: v.weight !== null && v.weight !== undefined ? Number(v.weight) : null,
    glucose: v.glucose !== null && v.glucose !== undefined ? Number(v.glucose) : null,
  }));

  if (overrides?.excludeLatestVitalId && historyList.length > 1) {
    historyList = historyList.slice(0, -1);
  }

  const riskResult = evaluateHybridClinicalRisk({
    age: Number(m.age || 25),
    week: Number(m.week || 20),
    bpSystolic: bpSys,
    bpDiastolic: bpDia,
    hbLevel,
    weightKg,
    glucoseLevel,
    urineProtein: overrides?.urineProtein ?? latestAnc?.urine_protein ?? null,
    urineSugar: overrides?.urineSugar ?? latestAnc?.urine_sugar ?? null,
    pedalEdema:
      overrides?.pedalEdema !== undefined
        ? overrides.pedalEdema
        : Boolean(latestAnc?.pedal_edema),
    fetalMovements: overrides?.fetalMovements ?? latestAnc?.fetal_movements ?? null,
    fetalHeartRate:
      overrides?.fetalHeartRate !== undefined
        ? overrides.fetalHeartRate
        : latestAnc?.fetal_heart_rate ?? null,
    hivStatus: overrides?.hivStatus ?? m.hiv_status ?? null,
    vdrlStatus: overrides?.vdrlStatus ?? m.vdrl_status ?? null,
    hbsagStatus: overrides?.hbsagStatus ?? m.hbsag_status ?? null,
    existingConditions: m.existing_conditions,
    previousComplications: m.previous_complications,
    ifaAdherence: m.ifa_adherence,
    dangerSigns,
    symptomNotes,
    labsPending: Boolean(m.labs_pending),
    missedAncCount,
    vitalsHistory: historyList,
  });

  const ragAssessment = await runObstetricTextbookRag({
    motherName: String(m.name),
    age: Number(m.age || 25),
    week: Number(m.week || 20),
    bp: `${bpSys}/${bpDia}`,
    hbLevel,
    weightKg,
    glucoseLevel,
    urineProtein: overrides?.urineProtein ?? latestAnc?.urine_protein ?? null,
    dangerSigns,
    symptomNotes,
    previousComplications: m.previous_complications,
    existingConditions: m.existing_conditions,
    ifaAdherence: m.ifa_adherence,
    doctorNotes,
    riskResult,
  });

  await execute(
    `UPDATE mothers
     SET risk_level = ?,
         risk_score = ?,
         ai_risk_explanation = ?,
         risk_breakdown_json = ?,
         rag_assessment_json = ?
     WHERE id = ?`,
    [
      riskResult.riskLevel,
      riskResult.riskScore,
      riskResult.explanation,
      JSON.stringify(riskResult),
      JSON.stringify(ragAssessment),
      motherId,
    ]
  );

  return { riskResult, ragAssessment };
}
