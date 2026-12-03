export interface DangerSignOption {
  id: string;
  label: string;
  severity: 'critical' | 'moderate';
  keywords: string[];
}

export const MATERNAL_DANGER_SIGNS: DangerSignOption[] = [
  { id: 'severe_headache', label: 'Severe headache', severity: 'critical', keywords: ['headache', 'pre-eclampsia'] },
  { id: 'blurred_vision', label: 'Blurred vision / visual disturbances', severity: 'critical', keywords: ['vision', 'blur', 'eclampsia'] },
  { id: 'edema', label: 'Swelling in hands/face/feet (Edema)', severity: 'moderate', keywords: ['edema', 'swelling', 'pre-eclampsia'] },
  { id: 'dizziness_fatigue', label: 'Severe dizziness / extreme fatigue / breathlessness', severity: 'moderate', keywords: ['anemia', 'dizziness', 'fatigue', 'breathless'] },
  { id: 'persistent_vomiting', label: 'Persistent vomiting (unable to keep fluids down)', severity: 'moderate', keywords: ['hyperemesis', 'vomiting', 'dehydration'] },
  { id: 'vaginal_bleeding', label: 'Vaginal bleeding or spotting', severity: 'critical', keywords: ['bleeding', 'hemorrhage', 'placenta'] },
  { id: 'epigastric_pain', label: 'Severe abdominal / epigastric pain', severity: 'critical', keywords: ['epigastric', 'abdominal pain', 'hellp'] },
  { id: 'reduced_fetal', label: 'Reduced or absent fetal movements', severity: 'critical', keywords: ['fetal movement', 'kick', 'stillbirth'] },
  { id: 'high_fever', label: 'High fever / chills', severity: 'critical', keywords: ['fever', 'sepsis', 'infection'] },
];

export interface VitalsPoint {
  gestational_week: number;
  recorded_date: string;
  systolic: number;
  diastolic: number;
  hb_level: number | null;
  weight: number | null;
  glucose?: number | null;
}

export interface HybridRiskInput {
  age: number;
  week: number;
  bpSystolic: number;
  bpDiastolic: number;
  hbLevel: number | null;
  weightKg: number | null;
  glucoseLevel: number | null;
  urineProtein?: string | null;
  urineSugar?: string | null;
  pedalEdema?: boolean;
  fetalMovements?: string | null;
  fetalHeartRate?: number | null;
  hivStatus?: string | null;
  vdrlStatus?: string | null;
  hbsagStatus?: string | null;
  existingConditions?: string | null;
  previousComplications?: string | null;
  ifaAdherence?: 'Taking regularly' | 'Irregular' | 'Not started' | string | null;
  dangerSigns?: string[];
  symptomNotes?: string | null;
  labsPending?: boolean;
  missedAncCount?: number;
  vitalsHistory?: VitalsPoint[];
}

export interface HybridRiskResult {
  riskLevel: 'green' | 'yellow' | 'red';
  riskScore: number;
  guardrailsTriggered: string[];
  longitudinalAlerts: string[];
  deltas: {
    deltaBpSys: number | null;
    deltaBpDia: number | null;
    deltaHb: number | null;
    deltaWeight: number | null;
    weeksSpan: number | null;
  };
  missedAncCount: number;
  explanation: string;
}

/**
 * Hybrid Clinical Risk Engine:
 * 1) Non-overridable RMNCH+A Hard Safety Guardrails (guarantees RED on emergencies)
 * 2) Longitudinal Velocity Scoring (ΔBP, ΔHb, ΔWeight across mother_vitals_history + missed ANC count)
 * 3) Symptom, Obstetric History & IFA Adherence Scoring
 */
export function evaluateHybridClinicalRisk(input: HybridRiskInput): HybridRiskResult {
  const guardrailsTriggered: string[] = [];
  const longitudinalAlerts: string[] = [];
  const reasons: string[] = [];

  let score = 12;

  const sys = Number(input.bpSystolic || 120);
  const dia = Number(input.bpDiastolic || 80);
  const hb = input.hbLevel !== null && input.hbLevel !== undefined ? Number(input.hbLevel) : null;
  const glucose =
    input.glucoseLevel !== null && input.glucoseLevel !== undefined ? Number(input.glucoseLevel) : null;
  const age = Number(input.age || 25);
  const dangerSigns = Array.isArray(input.dangerSigns) ? input.dangerSigns : [];
  const missedAnc = Math.max(0, Number(input.missedAncCount || 0));

  // ── 1. RMNCH+A HARD SAFETY GUARDRAILS ────────────────────────────────────
  if (sys >= 140 || dia >= 90) {
    const msg = `RMNCH+A Guardrail: Hypertension / PIH threshold breached (BP ${sys}/${dia} mmHg >= 140/90)`;
    guardrailsTriggered.push(msg);
    reasons.push(msg);
    score += 42;
  } else if (sys >= 130 || dia >= 85) {
    reasons.push(`Borderline elevated BP (${sys}/${dia} mmHg)`);
    score += 20;
  }

  if (hb !== null && !input.labsPending) {
    if (hb < 7.0) {
      const msg = `RMNCH+A Guardrail: Severe Maternal Anemia (Hb ${hb} g/dL < 7.0)`;
      guardrailsTriggered.push(msg);
      reasons.push(msg);
      score += 48;
    } else if (hb < 10.0) {
      reasons.push(`Moderate Anemia (Hb ${hb} g/dL)`);
      score += 25;
    } else if (hb < 11.0) {
      reasons.push(`Mild Anemia (Hb ${hb} g/dL)`);
      score += 12;
    }
  }

  const urineProt = String(input.urineProtein || 'Negative');
  if (urineProt === '+2' || urineProt === '+3') {
    const msg = `RMNCH+A Guardrail: Significant Proteinuria (${urineProt}) — Pre-eclampsia Workup`;
    guardrailsTriggered.push(msg);
    reasons.push(msg);
    score += 38;
  } else if (urineProt === '+1') {
    reasons.push(`Mild Proteinuria (+1)`);
    score += 24;
  }

  if (input.fetalMovements === 'Absent' || input.fetalMovements === 'Reduced') {
    const msg = `RMNCH+A Guardrail: ${input.fetalMovements} fetal movements — urgent NST/OB review`;
    guardrailsTriggered.push(msg);
    reasons.push(msg);
    score += 40;
  }

  if (input.fetalHeartRate != null && (input.fetalHeartRate < 110 || input.fetalHeartRate > 160)) {
    const msg = `RMNCH+A Guardrail: Abnormal FHR (${input.fetalHeartRate} bpm outside 110–160)`;
    guardrailsTriggered.push(msg);
    reasons.push(msg);
    score += 38;
  }

  if (
    input.hivStatus === 'Reactive' ||
    input.vdrlStatus === 'Reactive' ||
    input.hbsagStatus === 'Positive'
  ) {
    const msg = 'RMNCH+A Guardrail: Positive infectious screening — specialist PMTCT/OB protocol';
    guardrailsTriggered.push(msg);
    reasons.push(msg);
    score += 36;
  }

  // Critical danger-sign pills
  const criticalSelected = dangerSigns.filter((label) => {
    const opt = MATERNAL_DANGER_SIGNS.find((d) => d.label === label);
    return opt?.severity === 'critical';
  });
  if (criticalSelected.length > 0) {
    const msg = `RMNCH+A Guardrail: Critical symptom(s) reported — ${criticalSelected.join(', ')}`;
    guardrailsTriggered.push(msg);
    reasons.push(msg);
    score += 40;
  } else if (dangerSigns.length > 0) {
    reasons.push(`Reported symptoms: ${dangerSigns.join(', ')}`);
    score += 18;
  }

  // Free-text emergency keyword safety floor
  const notesLower = String(input.symptomNotes || '').toLowerCase();
  if (/bleeding|seizure|fits|unconscious|blurred vision|not moving|water broke/.test(notesLower)) {
    const msg = 'RMNCH+A Guardrail: Red-flag symptom keyword detected in ASHA observation notes';
    if (!guardrailsTriggered.includes(msg)) {
      guardrailsTriggered.push(msg);
      reasons.push(msg);
      score += 35;
    }
  }

  // ── 2. LONGITUDINAL VELOCITY ENGINE (ΔBP, ΔHb, ΔWeight, Missed ANC) ──────
  let deltaBpSys: number | null = null;
  let deltaBpDia: number | null = null;
  let deltaHb: number | null = null;
  let deltaWeight: number | null = null;
  let weeksSpan: number | null = null;

  const history = Array.isArray(input.vitalsHistory)
    ? [...input.vitalsHistory].sort((a, b) => a.gestational_week - b.gestational_week)
    : [];

  if (history.length >= 1) {
    // Compare current reading against earliest/previous reading in trajectory
    const prev = history[history.length - 1];
    const baseline = history[0];
    const span = Math.max(1, (input.week || prev.gestational_week) - prev.gestational_week);
    const totalSpan = Math.max(1, (input.week || baseline.gestational_week) - baseline.gestational_week);
    weeksSpan = span;

    deltaBpSys = sys - prev.systolic;
    deltaBpDia = dia - prev.diastolic;
    const totalDeltaSys = sys - baseline.systolic;

    if (deltaBpSys >= 15 || totalDeltaSys >= 25) {
      const alert = `Longitudinal Alert: +${Math.max(deltaBpSys, totalDeltaSys)} mmHg systolic BP rise over ${
        deltaBpSys >= 15 ? span : totalSpan
      } wk(s) (${prev.systolic}/${prev.diastolic} -> ${sys}/${dia})`;
      longitudinalAlerts.push(alert);
      reasons.push(alert);
      score += 24;
    } else if (deltaBpDia >= 10) {
      const alert = `Longitudinal Alert: +${deltaBpDia} mmHg diastolic BP jump (${prev.diastolic} -> ${dia})`;
      longitudinalAlerts.push(alert);
      reasons.push(alert);
      score += 18;
    }

    if (hb !== null && prev.hb_level !== null && prev.hb_level !== undefined) {
      deltaHb = Number((hb - Number(prev.hb_level)).toFixed(1));
      if (deltaHb <= -1.0) {
        const alert = `Longitudinal Alert: Hemoglobin dropped by ${Math.abs(deltaHb)} g/dL (${prev.hb_level} -> ${hb})`;
        longitudinalAlerts.push(alert);
        reasons.push(alert);
        score += 20;
      }
    }

    if (input.weightKg != null && prev.weight != null) {
      deltaWeight = Number((Number(input.weightKg) - Number(prev.weight)).toFixed(1));
      const gainPerWeek = deltaWeight / span;
      if (span >= 1 && gainPerWeek >= 1.2) {
        const alert = `Longitudinal Alert: Rapid weight gain +${deltaWeight} kg in ${span} wk(s) — check for occult edema`;
        longitudinalAlerts.push(alert);
        reasons.push(alert);
        score += 14;
      }
    }
  }

  if (missedAnc >= 2) {
    const alert = `Missed ANC Alert: ${missedAnc} overdue/missed ANC visit(s)`;
    longitudinalAlerts.push(alert);
    reasons.push(alert);
    score += 18;
  } else if (missedAnc === 1) {
    const alert = 'Missed ANC Alert: 1 overdue ANC visit';
    longitudinalAlerts.push(alert);
    reasons.push(alert);
    score += 10;
  }

  // ── 3. METABOLIC, OBSTETRIC HISTORY & ADHERENCE FACTORS ──────────────────
  if (glucose !== null && !input.labsPending && glucose >= 140) {
    reasons.push(`Elevated blood glucose (${glucose} mg/dL)`);
    score += 24;
  }

  if (input.pedalEdema && sys >= 130) {
    reasons.push('Pedal edema combined with elevated BP');
    score += 18;
  } else if (input.pedalEdema) {
    reasons.push('Pedal edema observed');
    score += 10;
  }

  if (age < 19 || age > 35) {
    reasons.push(`Maternal age factor (${age} yrs)`);
    score += 12;
  }

  const prevComp = String(input.previousComplications || '').trim();
  if (prevComp && prevComp !== 'None') {
    reasons.push(`Previous obstetric history: ${prevComp}`);
    score += prevComp.toLowerCase().includes('pre-eclampsia') || prevComp.toLowerCase().includes('stillbirth') ? 22 : 14;
  }

  const existingCond = String(input.existingConditions || '').trim();
  if (existingCond && existingCond !== 'None' && existingCond !== 'Normal') {
    reasons.push(`Existing condition: ${existingCond}`);
    score += 16;
  }

  if (input.ifaAdherence === 'Not started') {
    reasons.push('IFA supplementation not started');
    score += 10;
  } else if (input.ifaAdherence === 'Irregular') {
    reasons.push('Irregular IFA adherence');
    score += 6;
  }

  score = Math.min(98, Math.max(10, score));

  // Hard floor: any RMNCH+A guardrail guarantees RED tier (>= 68)
  if (guardrailsTriggered.length > 0) {
    score = Math.max(score, 68);
  }

  const riskLevel: 'green' | 'yellow' | 'red' =
    guardrailsTriggered.length > 0 || score >= 65
      ? 'red'
      : score >= 35
      ? 'yellow'
      : 'green';

  const explanation =
    reasons.length > 0
      ? `${reasons.join(' • ')}.`
      : 'Normal baseline and trajectory parameters. Continue routine RMNCH+A ANC care.';

  return {
    riskLevel,
    riskScore: score,
    guardrailsTriggered,
    longitudinalAlerts,
    deltas: {
      deltaBpSys,
      deltaBpDia,
      deltaHb,
      deltaWeight,
      weeksSpan,
    },
    missedAncCount: missedAnc,
    explanation,
  };
}
