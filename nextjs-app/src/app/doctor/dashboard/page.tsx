'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Users,
  ShieldAlert,
  FileSpreadsheet,
  PhoneCall,
  Clock,
  MapPin,
  ChevronRight,
  ArrowRight,
  Stethoscope,
  Loader2,
  Save,
  TrendingUp,
  Calendar,
  BookOpen,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  AlertTriangle
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';
import { useLanguage } from '../components/LanguageContext';
import { useDoctorData, AssignedMotherRecord } from '../components/DoctorDataContext';
import type { HybridRiskResult } from '@/lib/clinicalRiskEngine';
import type { ObstetricRagAssessment } from '@/lib/obstetricRag';

function parseJsonSafe<T>(raw: string | null | undefined): T | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function severityStyle(risk: string) {
  if (risk === 'red') return 'bg-red-100 text-red-700 border-red-200';
  if (risk === 'yellow') return 'bg-amber-100 text-amber-800 border-amber-200';
  return 'bg-emerald-100 text-emerald-700 border-emerald-200';
}

export default function DoctorDashboard() {
  const { t } = useLanguage();
  const {
    doctorProfile,
    assignedPatients,
    reports,
    referrals,
    loadingPatients,
    updateAssignmentStatus,
    rerunClinicalRag,
  } = useDoctorData();

  const [selected, setSelected] = useState<AssignedMotherRecord | null>(null);
  const [statusInput, setStatusInput] = useState<AssignedMotherRecord['consultation_status']>('pending');
  const [remarksInput, setRemarksInput] = useState('');
  const [bpInput, setBpInput] = useState('');
  const [hbInput, setHbInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [rerunningRag, setRerunningRag] = useState(false);
  const [citationsOpen, setCitationsOpen] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const openMotherPanel = (m: AssignedMotherRecord) => {
    setSelected(m);
    setStatusInput(m.consultation_status);
    setRemarksInput(m.doctor_remarks || m.doctor_notes || '');
    setBpInput(m.bp || '120/80');
    setHbInput(String(m.hb_level || 11.0));
    setSaveSuccess(null);
  };

  // Auto-select the first appointed mother so the clinical panel is populated on load
  React.useEffect(() => {
    if (!selected && assignedPatients.length > 0) {
      openMotherPanel(assignedPatients[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignedPatients]);

  const handleSaveConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setSaveSuccess(null);
    try {
      const vitalsChanged =
        bpInput.trim() !== (selected.bp || '') ||
        Number(hbInput) !== Number(selected.hb_level);

      await updateAssignmentStatus(
        selected.assignment_id,
        statusInput,
        remarksInput,
        vitalsChanged
          ? {
              bp: bpInput.trim() || undefined,
              hb_level: hbInput ? Number(hbInput) : undefined,
            }
          : undefined
      );
      setSaveSuccess('Consultation status, vitals, and clinical remarks saved to MySQL.');
    } finally {
      setSaving(false);
    }
  };

  const totalPatients = assignedPatients.length;
  const redRiskCount = assignedPatients.filter(
    (p) => p.risk_level === 'red' || p.urgency === 'critical'
  ).length;
  const pendingCount = assignedPatients.filter(
    (p) => p.consultation_status === 'pending' || p.consultation_status === 'in_review'
  ).length;
  const pendingReportsCount = reports.filter((r) => r.status === 'pending').length;
  const activeSOSReferrals = referrals.filter((r) => r.status !== 'admitted');

  // Keep selected synchronized after refresh
  const activeSelected = selected
    ? assignedPatients.find((p) => p.assignment_id === selected.assignment_id) || selected
    : null;

  const selectedChartData =
    activeSelected?.vitalsHistory?.map((v) => ({
      label: `Wk ${v.gestational_week}`,
      systolic: v.systolic,
      diastolic: v.diastolic,
      hb: v.hb_level,
    })) || [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-2 md:space-y-0">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#2A1525] tracking-tight">
            {t('clinicalOverview')}
          </h1>
          <p className="text-sm text-[#2A1525]/60 font-sans font-medium mt-1">
            {doctorProfile?.name || 'Doctor'} • {doctorProfile?.hospital_name || 'Assigned Facility'} — Strictly isolated to mothers appointed to you
          </p>
        </div>
        <div className="text-xs text-[#2A1525]/70 font-medium bg-[#FFFFFF] border border-[#C8877A]/15 px-3 py-1.5 rounded-lg shadow-sm">
          Active Panel: <span className="text-[#2A1525] font-bold">{totalPatients} Appointed Mothers</span>
        </div>
      </div>

      {/* Critical SOS Alarm Banner */}
      {activeSOSReferrals.length > 0 && (
        <div className="bg-red-50 border-l-4 border-red-600 p-4 rounded-r-xl shadow-sm flex flex-col md:flex-row md:items-center md:justify-between space-y-3 md:space-y-0">
          <div className="flex items-start space-x-3">
            <ShieldAlert className="h-5 w-5 text-red-600 mt-0.5 flex-shrink-0" />
            <div>
              <h4 className="font-serif font-bold text-red-800 text-base">
                CRITICAL: Emergency SOS Transit Active
              </h4>
              <p className="text-xs text-red-700 font-sans font-medium mt-0.5">
                {activeSOSReferrals[0].patientName} → {activeSOSReferrals[0].targetHospital}: {activeSOSReferrals[0].reason}
              </p>
            </div>
          </div>
          <Link
            href="/doctor/emergency"
            className="flex items-center space-x-1.5 text-xs font-bold text-red-800 hover:text-red-950 transition bg-red-100 hover:bg-red-200 px-3.5 py-1.5 rounded-lg border border-red-300 w-fit"
          >
            <span>Open Emergency Ward</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* 5 Core Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#FFFFFF] p-5 rounded-xl border border-[#C8877A]/10 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#2A1525]/60 uppercase tracking-wider">
              {t('activePatients')}
            </span>
            <div className="p-2 bg-[#FEFAF8] rounded-lg border border-[#C8877A]/10">
              <Users className="h-4.5 w-4.5 text-[#C8877A]" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-serif font-bold text-[#2A1525]">{totalPatients}</span>
            <div className="text-[10px] text-emerald-700 font-semibold flex items-center space-x-1 mt-1">
              <TrendingUp className="h-3 w-3" />
              <span>ASHA Referred</span>
            </div>
          </div>
        </div>

        <div className="bg-[#FFFFFF] p-5 rounded-xl border border-[#C8877A]/10 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#2A1525]/60 uppercase tracking-wider">
              Pending Review
            </span>
            <div className="p-2 bg-[#EDE4F5] rounded-lg border border-[#C4A8D4]/10">
              <Clock className="h-4.5 w-4.5 text-[#C4A8D4]" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-serif font-bold text-[#2A1525]">{pendingCount}</span>
            <div className="text-[10px] text-[#2A1525]/50 font-medium mt-1">Awaiting consultation</div>
          </div>
        </div>

        <div className="bg-[#FFFFFF] p-5 rounded-xl border border-[#C8877A]/10 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#2A1525]/60 uppercase tracking-wider">
              High-Risk Alerts
            </span>
            <div className="p-2 bg-red-50 rounded-lg border border-red-100">
              <ShieldAlert className="h-4.5 w-4.5 text-red-600" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-serif font-bold text-red-600">{redRiskCount}</span>
            <div className="text-[10px] text-red-500 font-semibold mt-1">Critical priority</div>
          </div>
        </div>

        <div className="bg-[#FFFFFF] p-5 rounded-xl border border-[#C8877A]/10 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#2A1525]/60 uppercase tracking-wider">
              Lab Reports
            </span>
            <div className="p-2 bg-[#FEFAF8] rounded-lg border border-[#C8877A]/10">
              <FileSpreadsheet className="h-4.5 w-4.5 text-[#C8877A]" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-serif font-bold text-[#2A1525]">{pendingReportsCount}</span>
            <div className="text-[10px] text-[#2A1525]/50 font-medium mt-1">Pending review</div>
          </div>
        </div>

        <div className="bg-[#FFFFFF] p-5 rounded-xl border border-[#C8877A]/10 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#2A1525]/60 uppercase tracking-wider">
              SOS Referrals
            </span>
            <div className="p-2 bg-amber-50 rounded-lg border border-amber-100">
              <PhoneCall className="h-4.5 w-4.5 text-amber-600" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-serif font-bold text-[#2A1525]">{activeSOSReferrals.length}</span>
            <div className="text-[10px] text-[#2A1525]/50 font-medium mt-1">Active transits</div>
          </div>
        </div>
      </div>

      {/* Main Split: Appointed Mothers Triage + Longitudinal Clinical Dossier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 bg-[#FFFFFF] border border-[#C8877A]/15 rounded-2xl p-5 space-y-4 shadow-sm">
          <div className="flex justify-between items-center border-b border-[#C8877A]/10 pb-3">
            <div>
              <h2 className="font-serif text-lg font-bold text-[#2A1525]">
                Referred & Appointed Mothers ({totalPatients})
              </h2>
              <p className="text-[11px] text-[#2A1525]/55">
                Mothers referred to {doctorProfile?.name || 'you'} by ASHA workers
              </p>
            </div>
            <Link href="/doctor/queue" className="text-xs font-semibold text-[#C8877A] hover:underline flex items-center gap-0.5">
              Triage Queue <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loadingPatients ? (
            <div className="py-12 flex justify-center items-center gap-2 text-xs text-[#8A7A82]">
              <Loader2 className="w-4 h-4 animate-spin text-[#C8877A]" /> Loading appointed mothers...
            </div>
          ) : assignedPatients.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-xs text-[#8A7A82]">
              <Stethoscope className="w-8 h-8 mx-auto text-[#C8877A]/50" />
              <p className="font-semibold text-[#2A1525]">No mothers appointed to you yet.</p>
              <p>
                Only mothers explicitly referred and appointed to {doctorProfile?.name || 'your account'} by an ASHA worker appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {assignedPatients.map((m) => {
                const isSelected = activeSelected?.assignment_id === m.assignment_id;
                return (
                  <div
                    key={m.assignment_id}
                    onClick={() => openMotherPanel(m)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer space-y-2 ${
                      isSelected
                        ? 'bg-[#2A1525] text-white border-[#2A1525]'
                        : 'bg-[#FEFAF8] hover:bg-[#F5E8E6]/40 border-[#C8877A]/15 text-[#2A1525]'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <h3 className="font-bold text-sm">{m.name}</h3>
                        <p className={`text-[11px] ${isSelected ? 'text-[#D8A48F]' : 'text-[#8A7A82]'}`}>
                          Age {m.age} • Week {m.week} • {m.village || 'Area N/A'}
                          {m.distance_km != null ? ` (${m.distance_km} km away)` : ''}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase ${severityStyle(
                          m.risk_level
                        )}`}
                      >
                        {m.risk_level === 'red' ? 'Critical' : m.risk_level === 'yellow' ? 'Moderate' : 'Normal'}
                      </span>
                    </div>

                    <p className={`text-xs ${isSelected ? 'text-white/85' : 'text-[#2A1525]/80'}`}>
                      {m.existing_conditions && m.existing_conditions !== 'None'
                        ? `Condition: ${m.existing_conditions}`
                        : m.referral_notes || 'Routine ANC OB-GYN review'}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                      <span className="font-mono">
                        BP: {m.bp || '120/80'} • Hb: {m.hb_level} g/dL • {m.vitalsHistory?.length || 1} vital log(s)
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold uppercase text-[10px] ${
                          isSelected ? 'bg-white/15 text-[#D8A48F]' : 'bg-[#F5E8E6] text-[#2A1525]'
                        }`}
                      >
                        {m.consultation_status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT: Selected Mother Review, Longitudinal Progression Preview & Consultation Update */}
        <div className="lg:col-span-6 bg-[#FFFFFF] border border-[#C8877A]/15 rounded-2xl p-6 shadow-sm">
          {!activeSelected ? (
            <div className="py-16 text-center text-xs text-[#8A7A82] space-y-2">
              <Stethoscope className="w-8 h-8 text-[#C8877A]/50 mx-auto" />
              <p className="font-semibold text-[#2A1525]">Select an Appointed Mother</p>
              <p>Review longitudinal progression, referral notes, visit history, and record your clinical remarks.</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="border-b border-[#C8877A]/15 pb-4">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h3 className="font-serif text-xl font-bold text-[#2A1525]">{activeSelected.name}</h3>
                    <p className="text-xs text-[#8A7A82]">
                      Age {activeSelected.age} • Gestational Week {activeSelected.week} • Gravida {activeSelected.gravida} / Parity {activeSelected.parity}
                    </p>
                  </div>
                  <Link
                    href={`/doctor/patient/${activeSelected.mother_id}`}
                    className="px-3 py-1.5 rounded-lg bg-[#F5E8E6] text-[#2A1525] text-xs font-bold hover:bg-[#C8877A] hover:text-white transition-all"
                  >
                    Open Full Dossier &rarr;
                  </Link>
                </div>

                <div className="mt-3 space-y-1 text-xs text-[#2A1525]/80">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C8877A]" />
                    <span>
                      {activeSelected.address || activeSelected.village || 'Address N/A'}
                      {activeSelected.distance_km != null
                        ? ` • ${activeSelected.distance_km} km from ${activeSelected.referral_hospital}`
                        : ''}
                    </span>
                  </p>
                  {activeSelected.phone && (
                    <p className="flex items-center gap-1.5">
                      <PhoneCall className="w-3.5 h-3.5 text-[#C8877A]" />
                      <span>{activeSelected.phone}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Clinical Risk Banner: Tier, Score, Guardrails & Longitudinal Alerts */}
              {(() => {
                const riskBreakdown = parseJsonSafe<HybridRiskResult>(activeSelected.risk_breakdown_json);
                const ragAssessment = parseJsonSafe<ObstetricRagAssessment>(activeSelected.rag_assessment_json);
                const dangerSigns = parseJsonSafe<string[]>(activeSelected.danger_signs) || [];
                const tierColor =
                  activeSelected.risk_level === 'red'
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : activeSelected.risk_level === 'yellow'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900';

                return (
                  <div className="space-y-3">
                    <div className={`rounded-xl border p-3.5 space-y-2 ${tierColor}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ShieldAlert className="w-4 h-4 shrink-0" />
                          <span className="text-xs font-bold uppercase tracking-wider">
                            Clinical Risk Tier: {activeSelected.risk_level.toUpperCase()} ({activeSelected.risk_score}%)
                          </span>
                        </div>
                        {activeSelected.ifa_adherence && (
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/75 border border-black/10">
                            IFA: {activeSelected.ifa_adherence}
                          </span>
                        )}
                      </div>

                      {riskBreakdown?.guardrailsTriggered && riskBreakdown.guardrailsTriggered.length > 0 && (
                        <div className="space-y-1">
                          {riskBreakdown.guardrailsTriggered.map((g, i) => (
                            <div
                              key={i}
                              className="text-[11px] font-semibold bg-white/80 border border-red-200 text-red-800 rounded-lg px-2.5 py-1 flex items-center gap-1.5"
                            >
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-red-600" />
                              <span>{g}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {riskBreakdown?.longitudinalAlerts && riskBreakdown.longitudinalAlerts.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {riskBreakdown.longitudinalAlerts.map((al, i) => (
                            <span
                              key={i}
                              className="text-[10px] font-mono font-semibold bg-white/90 border border-amber-300 text-amber-900 px-2.5 py-1 rounded-full"
                            >
                              {al}
                            </span>
                          ))}
                        </div>
                      )}

                      {dangerSigns.length > 0 && (
                        <p className="text-[11px]">
                          <strong>ASHA Danger Signs:</strong> {dangerSigns.join(', ')}
                          {activeSelected.symptom_notes ? ` — "${activeSelected.symptom_notes}"` : ''}
                        </p>
                      )}
                    </div>

                    {/* Textbook RAG Clinical Assessment Card */}
                    <div className="bg-[#FEFAF8] border border-[#C8877A]/25 rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <BookOpen className="w-4 h-4 text-[#C8877A]" />
                          <h4 className="text-xs font-bold uppercase tracking-wider text-[#2A1525]">
                            Textbook RAG Clinical Assessment
                          </h4>
                        </div>
                        <button
                          type="button"
                          disabled={rerunningRag}
                          onClick={async () => {
                            setRerunningRag(true);
                            try {
                              await rerunClinicalRag(activeSelected.mother_id, remarksInput);
                            } finally {
                              setRerunningRag(false);
                            }
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white border border-[#C8877A]/30 hover:bg-[#F5E8E6] text-[#2A1525] cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3 h-3 text-[#C8877A] ${rerunningRag ? 'animate-spin' : ''}`} />
                          <span>{rerunningRag ? 'Analyzing...' : 'Re-run Analysis'}</span>
                        </button>
                      </div>

                      {!ragAssessment ? (
                        <p className="text-xs text-[#8A7A82]">
                          Click Re-run Analysis to generate obstetric textbook differential flags and citations.
                        </p>
                      ) : (
                        <>
                          {ragAssessment.suspectedConditions.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {ragAssessment.suspectedConditions.map((cond, idx) => (
                                <span
                                  key={idx}
                                  className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#2A1525] text-[#FEFAF8]"
                                >
                                  {cond}
                                </span>
                              ))}
                            </div>
                          )}

                          <ul className="space-y-1.5 text-xs text-[#2A1525]/90 list-disc pl-4">
                            {ragAssessment.guidelineBullets.map((b, idx) => (
                              <li key={idx} className="leading-relaxed">{b}</li>
                            ))}
                          </ul>

                          {ragAssessment.citations.length > 0 && (
                            <div className="pt-1 border-t border-[#C8877A]/15">
                              <button
                                type="button"
                                onClick={() => setCitationsOpen((v) => !v)}
                                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#9E5D52] hover:text-[#2A1525] cursor-pointer"
                              >
                                {citationsOpen ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {citationsOpen ? 'Hide' : 'View'} Obstetric Textbook Citations ({ragAssessment.citations.length})
                                </span>
                              </button>

                              {citationsOpen && (
                                <div className="mt-2.5 space-y-2">
                                  {ragAssessment.citations.map((cit, idx) => (
                                    <div
                                      key={idx}
                                      className="bg-white border border-[#C8877A]/20 rounded-lg p-3 text-[11px] space-y-1"
                                    >
                                      <div className="font-bold text-[#2A1525]">
                                        {cit.book} — <span className="text-[#9E5D52]">{cit.section}</span> ({cit.page})
                                      </div>
                                      <p className="text-[#8A7A82] italic leading-relaxed">
                                        &ldquo;{cit.excerpt}&rdquo;
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Longitudinal Progression Mini-Chart */}
              <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#2A1525]">
                    Longitudinal BP & Hb Progression ({selectedChartData.length} logged point{selectedChartData.length === 1 ? '' : 's'})
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-[#C8877A]/20 text-[#C8877A]">
                    {activeSelected.is_preseeded ? 'Pre-Seeded ANC History' : 'Live Baseline & Growth'}
                  </span>
                </div>

                {selectedChartData.length <= 1 ? (
                  <div className="text-[11px] text-[#8A7A82] bg-white rounded-lg p-3 border border-[#C8877A]/10">
                    Baseline recorded at <strong>Week {activeSelected.week}</strong> (BP{' '}
                    <span className="font-mono font-bold text-[#2A1525]">{activeSelected.bp || '120/80'}</span>, Hb{' '}
                    <span className="font-mono font-bold text-[#2A1525]">{activeSelected.hb_level} g/dL</span>). Log vitals below or complete ASHA home visits to grow the longitudinal curve organically.
                  </div>
                ) : (
                  <div className="h-40">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={selectedChartData} margin={{ top: 5, right: 10, left: -25, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5D5D0" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                        <Line type="monotone" dataKey="systolic" name="Systolic BP" stroke="#C8877A" strokeWidth={2} dot={{ r: 3 }} />
                        <Line type="monotone" dataKey="diastolic" name="Diastolic BP" stroke="#8C6B9E" strokeWidth={2} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* ASHA Referral Notes */}
              <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-3 text-xs space-y-1">
                <span className="font-bold text-[#2A1525] block">
                  Referral Note from {activeSelected.asha_name || 'ASHA Worker'}:
                </span>
                <p className="text-[#2A1525]/85">
                  {activeSelected.referral_notes || activeSelected.ai_risk_explanation || 'No referral notes provided.'}
                </p>
              </div>

              {/* Visit History */}
              <div className="space-y-1.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#8A7A82] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#C8877A]" /> ASHA Home Visits ({activeSelected.visits.length})
                </h4>
                {activeSelected.visits.length === 0 ? (
                  <p className="text-xs text-[#8A7A82]">No ASHA home visits logged yet.</p>
                ) : (
                  <div className="space-y-1 max-h-[110px] overflow-y-auto">
                    {activeSelected.visits.map((v) => (
                      <div key={v.id} className="text-[11px] bg-[#FEFAF8] border border-[#C8877A]/10 rounded-lg p-2">
                        <span className="font-semibold">
                          {v.visit_date} ({v.visit_type} • {v.status})
                        </span>
                        {v.bp_logged && <span className="ml-2 font-mono">BP: {v.bp_logged}</span>}
                        {v.hb_logged != null && <span className="ml-2 font-mono">Hb: {v.hb_logged}</span>}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Update Consultation Status, Vitals & Clinical Remarks */}
              <form onSubmit={handleSaveConsultation} className="space-y-3 pt-3 border-t border-[#C8877A]/15">
                {saveSuccess && (
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-3 py-2 rounded-xl text-xs">
                    {saveSuccess}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <label className="space-y-1">
                    <span className="font-semibold text-[#8A7A82]">Status</span>
                    <select
                      value={statusInput}
                      onChange={(e) =>
                        setStatusInput(e.target.value as AssignedMotherRecord['consultation_status'])
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#C8877A]/20 bg-[#FEFAF8]"
                    >
                      <option value="pending">Pending Review</option>
                      <option value="in_review">In Review</option>
                      <option value="scheduled">Scheduled</option>
                      <option value="completed">Completed</option>
                      <option value="admitted">Admitted</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="font-semibold text-[#8A7A82]">Log BP (mmHg)</span>
                    <input
                      type="text"
                      value={bpInput}
                      onChange={(e) => setBpInput(e.target.value)}
                      placeholder="120/80"
                      className="w-full px-3 py-2 rounded-lg border border-[#C8877A]/20 bg-[#FEFAF8]"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="font-semibold text-[#8A7A82]">Log Hb (g/dL)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={hbInput}
                      onChange={(e) => setHbInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#C8877A]/20 bg-[#FEFAF8]"
                    />
                  </label>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-[#8A7A82]">Doctor Clinical Remarks</span>
                  <textarea
                    rows={2}
                    value={remarksInput}
                    onChange={(e) => setRemarksInput(e.target.value)}
                    placeholder="Enter obstetric assessment or instructions for ASHA worker..."
                    className="w-full px-3 py-2 rounded-lg border border-[#C8877A]/20 bg-[#FEFAF8]"
                  />
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2.5 rounded-xl bg-[#C8877A] hover:bg-[#b57366] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving...' : 'Update Consultation, Vitals & Remarks'}</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
