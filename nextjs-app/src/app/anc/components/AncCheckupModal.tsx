'use client';

import React, { useState, useMemo } from 'react';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  HeartPulse,
  FlaskConical,
  Pill,
  Calendar,
  Loader2,
  ShieldAlert
} from 'lucide-react';
import {
  RealAncMother,
  AncCheckupRecord,
  NewAncCheckupInput,
  useAncData
} from './AncDataContext';
import DangerSignSelector from '@/components/DangerSignSelector';

interface AncCheckupModalProps {
  mother: RealAncMother;
  appointmentId?: number;
  onClose: () => void;
  onSuccess?: () => void;
}

const MILESTONE_LABELS = [
  { num: 1, title: 'ANC-1 (<=12 wks)', desc: 'Registration, Baseline Labs, TT-1' },
  { num: 2, title: 'ANC-2 (14-26 wks)', desc: 'Weight, BP, Pallor, SFH, TT-2' },
  { num: 3, title: 'ANC-3 (28-34 wks)', desc: 'FHR, Edema, OGTT / Hb Repeat' },
  { num: 4, title: 'ANC-4 (36-40 wks)', desc: 'Birth Plan, Lie/Presentation, Term Check' },
];

export default function AncCheckupModal({
  mother,
  appointmentId,
  onClose,
  onSuccess,
}: AncCheckupModalProps) {
  const { checkups, recordAncCheckup, todayStr } = useAncData();

  const motherCheckups = useMemo(
    () =>
      checkups
        .filter((c) => Number(c.mother_id) === Number(mother.id))
        .sort((a, b) => a.visit_number - b.visit_number),
    [checkups, mother.id]
  );

  const nextVisitNum = Math.max(mother.ancVisitsCompleted, motherCheckups.length) + 1;
  const defaultStage =
    nextVisitNum === 1
      ? 'ANC-1 (<=12 wks)'
      : nextVisitNum === 2
      ? 'ANC-2 (14-26 wks)'
      : nextVisitNum === 3
      ? 'ANC-3 (28-34 wks)'
      : nextVisitNum === 4
      ? 'ANC-4 (36-40 wks)'
      : 'Follow-up / PMSMA';

  const [sysInit, diaInit] = String(mother.bp || '120/80').split('/').map(Number);

  const defaultNextDate = useMemo(() => {
    const d = new Date(todayStr || new Date().toISOString().split('T')[0]);
    d.setDate(d.getDate() + (mother.riskLevel === 'red' ? 7 : 28));
    return d.toISOString().split('T')[0];
  }, [todayStr, mother.riskLevel]);

  const [form, setForm] = useState<NewAncCheckupInput>({
    mother_id: Number(mother.id),
    visit_number: nextVisitNum,
    visit_stage: defaultStage,
    checkup_date: todayStr || new Date().toISOString().split('T')[0],
    gestational_week: mother.week || 12,
    mcp_card_issued: true,
    weight_kg: mother.weight || 56,
    height_cm: mother.heightCm || 155,
    bp_systolic: sysInit || 120,
    bp_diastolic: diaInit || 80,
    pallor: mother.hbLevel < 10 ? 'Moderate' : mother.hbLevel < 11 ? 'Mild' : 'None',
    pedal_edema: false,
    fundal_height_cm: mother.week >= 16 ? Math.max(14, mother.week - 1) : '',
    fetal_heart_rate: mother.week >= 14 ? 142 : '',
    fetal_movements: mother.week >= 18 ? 'Active' : 'Not Felt Yet',
    hb_level: mother.hbLevel || 11.0,
    urine_protein: 'Negative',
    urine_sugar: 'Negative',
    blood_glucose: mother.glucoseLevel || 95,
    blood_group_rh: mother.bloodGroup || 'O+',
    hiv_status: (mother.hivStatus as 'Non-Reactive' | 'Reactive' | 'Pending') || 'Pending',
    vdrl_status: (mother.vdrlStatus as 'Non-Reactive' | 'Reactive' | 'Pending') || 'Pending',
    hbsag_status: (mother.hbsagStatus as 'Negative' | 'Positive' | 'Pending') || 'Pending',
    td_dose_given: mother.ttDoses === 0 ? 'TT-1' : mother.ttDoses === 1 ? 'TT-2' : 'None',
    ifa_tablets_given: 30,
    calcium_tablets_given: 30,
    danger_signs_counseled: true,
    birth_plan_ready: (mother.week || 0) >= 28,
    notes: '',
    next_anc_date: defaultNextDate,
    appointment_id: appointmentId,
    danger_signs: [],
    symptom_notes: '',
  });

  const prevCheckup = motherCheckups[motherCheckups.length - 1] || null;
  const prevSys = prevCheckup?.bp_systolic ?? (sysInit || 120);
  const prevDia = prevCheckup?.bp_diastolic ?? (diaInit || 80);
  const prevHb = prevCheckup?.hb_level ?? mother.hbLevel ?? null;
  const prevWeight = prevCheckup?.weight_kg ?? mother.weight ?? null;
  const deltaSys = form.bp_systolic - prevSys;
  const deltaDia = form.bp_diastolic - prevDia;
  const deltaHb =
    prevHb !== null && form.hb_level !== ''
      ? Number((Number(form.hb_level) - Number(prevHb)).toFixed(1))
      : null;
  const deltaWeight =
    prevWeight !== null && form.weight_kg !== ''
      ? Number((Number(form.weight_kg) - Number(prevWeight)).toFixed(1))
      : null;

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bmiPreview =
    form.weight_kg && form.height_cm
      ? (Number(form.weight_kg) / ((Number(form.height_cm) / 100) ** 2)).toFixed(1)
      : '—';

  const autoFlags: string[] = [];
  if (form.bp_systolic >= 140 || form.bp_diastolic >= 90) {
    autoFlags.push(`Hypertension Alert (${form.bp_systolic}/${form.bp_diastolic} mmHg)`);
  }
  if (form.hb_level !== '' && Number(form.hb_level) < 10) {
    autoFlags.push(`Anemia Flag (Hb ${form.hb_level} g/dL)`);
  }
  if (form.urine_protein !== 'Negative' && form.urine_protein !== 'Trace') {
    autoFlags.push(`Proteinuria (${form.urine_protein})`);
  }
  if (form.blood_glucose !== '' && Number(form.blood_glucose) >= 140) {
    autoFlags.push(`GDM Alert (${form.blood_glucose} mg/dL)`);
  }
  if (form.fetal_movements === 'Reduced' || form.fetal_movements === 'Absent') {
    autoFlags.push(`Fetal Movement ${form.fetal_movements}`);
  }
  if (form.pedal_edema && form.bp_systolic >= 130) {
    autoFlags.push('Pedal Edema + Elevated BP');
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await recordAncCheckup(form);
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save ANC checkup');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C0B18]/60 backdrop-blur-sm p-3 sm:p-6">
      <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-2xl border border-[#C8877A]/20">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-[#2A1525] text-white px-6 py-4 flex items-center justify-between">
          <div>
            <h3 className="font-serif text-xl font-bold">
              ANC Checkup & Clinical Checklist — {mother.name}
            </h3>
            <p className="text-[11px] text-[#D8A48F]">
              MCP: {mother.mcpCardNumber} • Age {mother.age} • LMP: {mother.lmp || '—'} • EDD: {mother.edd || '—'} • Completed ANC: {mother.ancVisitsCompleted} / 4
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* 4 Core ANC Milestones Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
            {MILESTONE_LABELS.map((ms) => {
              const done = mother.ancVisitsCompleted >= ms.num || motherCheckups.some((c) => c.visit_number === ms.num);
              return (
                <div
                  key={ms.num}
                  className={`p-3 rounded-2xl border text-xs ${
                    done
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : ms.num === nextVisitNum
                      ? 'bg-[#F5E8E6]/60 border-[#C8877A] text-[#2A1525]'
                      : 'bg-[#FEFAF8] border-[#C8877A]/15 text-[#8A7A82]'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>{ms.title}</span>
                    {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                  </div>
                  <p className="text-[10px] mt-0.5 opacity-80">{ms.desc}</p>
                </div>
              );
            })}
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs">
              {error}
            </div>
          )}

          {autoFlags.length > 0 && (
            <div className="bg-red-50 border border-red-300 text-red-800 px-4 py-3 rounded-2xl text-xs flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Automatic High-Risk Flag Will Trigger:</p>
                <p>{autoFlags.join(' • ')}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Section 1: Visit & Pregnancy Tracking */}
            <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#2A1525] flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#C8877A]" /> 1. Visit & Pregnancy Stage
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Visit #</span>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={form.visit_number}
                    onChange={(e) => setForm({ ...form, visit_number: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">ANC Stage</span>
                  <select
                    value={form.visit_stage}
                    onChange={(e) => setForm({ ...form, visit_stage: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  >
                    <option value="ANC-1 (<=12 wks)">ANC-1 (&le;12 wks)</option>
                    <option value="ANC-2 (14-26 wks)">ANC-2 (14-26 wks)</option>
                    <option value="ANC-3 (28-34 wks)">ANC-3 (28-34 wks)</option>
                    <option value="ANC-4 (36-40 wks)">ANC-4 (36-40 wks)</option>
                    <option value="Follow-up / PMSMA">Follow-up / PMSMA</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Checkup Date</span>
                  <input
                    type="date"
                    required
                    value={form.checkup_date}
                    onChange={(e) => setForm({ ...form, checkup_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Gestational Age (Wks)</span>
                  <input
                    type="number"
                    min={1}
                    max={42}
                    value={form.gestational_week}
                    onChange={(e) => setForm({ ...form, gestational_week: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  />
                </label>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2A1525]">
                <input
                  type="checkbox"
                  checked={form.mcp_card_issued}
                  onChange={(e) => setForm({ ...form, mcp_card_issued: e.target.checked })}
                />
                <span>MCP / ANC Card Issued & Updated</span>
              </label>
            </div>

            {/* Section 2: Vitals & Physical Exam */}
            <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#2A1525] flex items-center gap-1.5">
                <HeartPulse className="w-4 h-4 text-[#C8877A]" /> 2. Vitals & Physical Examination
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82] flex items-center justify-between gap-1">
                    <span>BP Systolic (mmHg)</span>
                    <span className="text-[10px] font-mono text-[#9E5D52]">
                      Last: {prevSys}/{prevDia} ({deltaSys >= 0 ? `+${deltaSys}` : deltaSys})
                    </span>
                  </span>
                  <input
                    type="number"
                    value={form.bp_systolic}
                    onChange={(e) => setForm({ ...form, bp_systolic: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82] flex items-center justify-between gap-1">
                    <span>BP Diastolic (mmHg)</span>
                    <span className="text-[10px] font-mono text-[#8A7A82]">
                      {deltaDia >= 0 ? `+${deltaDia}` : deltaDia} mmHg
                    </span>
                  </span>
                  <input
                    type="number"
                    value={form.bp_diastolic}
                    onChange={(e) => setForm({ ...form, bp_diastolic: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82] flex items-center justify-between gap-1">
                    <span>Weight (kg)</span>
                    {prevWeight !== null && deltaWeight !== null && (
                      <span className="text-[10px] font-mono text-[#8A7A82]">
                        Last: {prevWeight} ({deltaWeight >= 0 ? `+${deltaWeight}` : deltaWeight})
                      </span>
                    )}
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    value={form.weight_kg}
                    onChange={(e) => setForm({ ...form, weight_kg: e.target.value === '' ? '' : Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Height (cm) • BMI: {bmiPreview}</span>
                  <input
                    type="number"
                    value={form.height_cm}
                    onChange={(e) => setForm({ ...form, height_cm: e.target.value === '' ? '' : Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Pallor Check</span>
                  <select
                    value={form.pallor}
                    onChange={(e) => setForm({ ...form, pallor: e.target.value as NewAncCheckupInput['pallor'] })}
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  >
                    <option value="None">None</option>
                    <option value="Mild">Mild</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Severe">Severe</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">SFH (cm)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={form.fundal_height_cm}
                    onChange={(e) =>
                      setForm({ ...form, fundal_height_cm: e.target.value === '' ? '' : Number(e.target.value) })
                    }
                    placeholder=">=16 wks"
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Fetal Heart Rate (bpm)</span>
                  <input
                    type="number"
                    value={form.fetal_heart_rate}
                    onChange={(e) =>
                      setForm({ ...form, fetal_heart_rate: e.target.value === '' ? '' : Number(e.target.value) })
                    }
                    placeholder="120-160"
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Fetal Movements</span>
                  <select
                    value={form.fetal_movements}
                    onChange={(e) =>
                      setForm({ ...form, fetal_movements: e.target.value as NewAncCheckupInput['fetal_movements'] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  >
                    <option value="Not Felt Yet">Not Felt Yet (&lt;18w)</option>
                    <option value="Active">Active</option>
                    <option value="Reduced">Reduced</option>
                    <option value="Absent">Absent</option>
                  </select>
                </label>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2A1525]">
                <input
                  type="checkbox"
                  checked={form.pedal_edema}
                  onChange={(e) => setForm({ ...form, pedal_edema: e.target.checked })}
                />
                <span>Pedal Edema Present</span>
              </label>
            </div>

            {/* Section 3: Essential Lab & Screening Tests */}
            <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#2A1525] flex items-center gap-1.5">
                <FlaskConical className="w-4 h-4 text-[#C8877A]" /> 3. Essential Lab & Infectious Screenings
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82] flex items-center justify-between gap-1">
                    <span>Hemoglobin (g/dL)</span>
                    {prevHb !== null && deltaHb !== null && (
                      <span className={`text-[10px] font-mono ${deltaHb < 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                        Last: {prevHb} ({deltaHb >= 0 ? `+${deltaHb}` : deltaHb})
                      </span>
                    )}
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    value={form.hb_level}
                    onChange={(e) =>
                      setForm({ ...form, hb_level: e.target.value === '' ? '' : Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Urine Protein</span>
                  <select
                    value={form.urine_protein}
                    onChange={(e) =>
                      setForm({ ...form, urine_protein: e.target.value as NewAncCheckupInput['urine_protein'] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  >
                    <option value="Negative">Negative</option>
                    <option value="Trace">Trace</option>
                    <option value="+1">+1</option>
                    <option value="+2">+2</option>
                    <option value="+3">+3</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Urine Sugar</span>
                  <select
                    value={form.urine_sugar}
                    onChange={(e) =>
                      setForm({ ...form, urine_sugar: e.target.value as NewAncCheckupInput['urine_sugar'] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  >
                    <option value="Negative">Negative</option>
                    <option value="Trace">Trace</option>
                    <option value="+1">+1</option>
                    <option value="+2">+2</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Blood Glucose (mg/dL)</span>
                  <input
                    type="number"
                    value={form.blood_glucose}
                    onChange={(e) =>
                      setForm({ ...form, blood_glucose: e.target.value === '' ? '' : Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Blood Group / Rh</span>
                  <select
                    value={form.blood_group_rh}
                    onChange={(e) => setForm({ ...form, blood_group_rh: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  >
                    {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">HIV Screening</span>
                  <select
                    value={form.hiv_status}
                    onChange={(e) =>
                      setForm({ ...form, hiv_status: e.target.value as NewAncCheckupInput['hiv_status'] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Non-Reactive">Non-Reactive</option>
                    <option value="Reactive">Reactive</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Syphilis / VDRL</span>
                  <select
                    value={form.vdrl_status}
                    onChange={(e) =>
                      setForm({ ...form, vdrl_status: e.target.value as NewAncCheckupInput['vdrl_status'] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Non-Reactive">Non-Reactive</option>
                    <option value="Reactive">Reactive</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">HBsAg Screening</span>
                  <select
                    value={form.hbsag_status}
                    onChange={(e) =>
                      setForm({ ...form, hbsag_status: e.target.value as NewAncCheckupInput['hbsag_status'] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Negative">Negative</option>
                    <option value="Positive">Positive</option>
                  </select>
                </label>
              </div>
            </div>

            {/* Section 4: Supplements, Immunization & Counseling */}
            <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#2A1525] flex items-center gap-1.5">
                <Pill className="w-4 h-4 text-[#C8877A]" /> 4. Immunization, Supplements & Counseling
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Td / TT Dose Given</span>
                  <select
                    value={form.td_dose_given}
                    onChange={(e) =>
                      setForm({ ...form, td_dose_given: e.target.value as NewAncCheckupInput['td_dose_given'] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  >
                    <option value="None">None</option>
                    <option value="TT-1">TT-1 / Td-1</option>
                    <option value="TT-2">TT-2 / Td-2</option>
                    <option value="Booster">Td Booster</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">IFA Tablets Issued</span>
                  <input
                    type="number"
                    min={0}
                    value={form.ifa_tablets_given}
                    onChange={(e) => setForm({ ...form, ifa_tablets_given: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Calcium Tablets Issued</span>
                  <input
                    type="number"
                    min={0}
                    value={form.calcium_tablets_given}
                    onChange={(e) => setForm({ ...form, calcium_tablets_given: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Next ANC Due Date</span>
                  <input
                    type="date"
                    value={form.next_anc_date}
                    onChange={(e) => setForm({ ...form, next_anc_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-5 pt-1 text-xs font-semibold text-[#2A1525]">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.danger_signs_counseled}
                    onChange={(e) => setForm({ ...form, danger_signs_counseled: e.target.checked })}
                  />
                  <span>Danger Signs Counseled</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.birth_plan_ready}
                    onChange={(e) => setForm({ ...form, birth_plan_ready: e.target.checked })}
                  />
                  <span>Birth / Institutional Delivery Plan Prepared</span>
                </label>
              </div>

              <div className="pt-2 border-t border-[#C8877A]/10">
                <DangerSignSelector
                  compact
                  selected={form.danger_signs || []}
                  onChange={(next) => setForm({ ...form, danger_signs: next })}
                />
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[#8A7A82]">
                  Clinical Notes, Symptom Observations &amp; Counseling Summary (Re-runs Textbook RAG)
                </span>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value, symptom_notes: e.target.value })}
                  placeholder="Enter checkup findings, observed symptoms, counseling advice, or referral plan..."
                  className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20 bg-white"
                />
              </label>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl border border-[#C8877A]/25 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-[#C8877A] hover:bg-[#b57366] text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{saving ? 'Saving Checkup...' : 'Complete & Save ANC Checkup'}</span>
              </button>
            </div>
          </form>

          {/* Past Recorded ANC Checkups Timeline */}
          <div className="space-y-3 pt-4 border-t border-[#C8877A]/15">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#2A1525]">
              Recorded ANC Checkup History ({motherCheckups.length})
            </h4>
            {motherCheckups.length === 0 ? (
              <p className="text-xs text-[#8A7A82] bg-[#FEFAF8] p-4 rounded-xl border border-[#C8877A]/10">
                No ANC checkups recorded yet for {mother.name}. Submitting the checklist above logs Visit #1 cleanly.
              </p>
            ) : (
              <div className="space-y-2.5">
                {motherCheckups.map((c: AncCheckupRecord) => (
                  <div
                    key={c.id}
                    className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
                      c.high_risk_detected
                        ? 'bg-red-50/50 border-red-200'
                        : 'bg-[#FEFAF8] border-[#C8877A]/15'
                    }`}
                  >
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <span className="font-bold text-[#2A1525]">
                        Visit #{c.visit_number} • {c.visit_stage} ({c.checkup_date}, Wk {c.gestational_week})
                      </span>
                      {c.high_risk_detected ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold text-[10px]">
                          <AlertTriangle className="w-3 h-3" /> High-Risk Flag
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                          Normal Visit
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-[#2A1525]/85">
                      <span>BP: {c.bp_systolic}/{c.bp_diastolic}</span>
                      <span>Hb: {c.hb_level ?? '—'} g/dL</span>
                      <span>Wt: {c.weight_kg ?? '—'} kg</span>
                      <span>Glucose: {c.blood_glucose ?? '—'}</span>
                      <span>Urine P/S: {c.urine_protein}/{c.urine_sugar}</span>
                      <span>Td: {c.td_dose_given}</span>
                      <span>IFA: +{c.ifa_tablets_given}</span>
                    </div>
                    <div className="text-[10px] text-[#8A7A82]">
                      Screenings: HIV ({c.hiv_status}) • VDRL ({c.vdrl_status}) • HBsAg ({c.hbsag_status})
                    </div>
                    {c.notes && <p className="text-[#2A1525]/80 italic">{c.notes}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
