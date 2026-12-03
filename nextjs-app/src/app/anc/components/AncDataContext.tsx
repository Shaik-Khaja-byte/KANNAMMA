'use client';

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { AncAppointment, AncReport, AncReferral, AncMessage } from '../data';

export type AncVisitStatus = 'overdue' | 'due_soon' | 'on_track' | 'unscheduled';

export interface AncCheckupRecord {
  id: number;
  mother_id: number;
  visit_number: number;
  visit_stage: string;
  checkup_date: string;
  gestational_week: number;
  mcp_card_issued: number;
  weight_kg: number | null;
  height_cm: number | null;
  bmi: number | null;
  bp_systolic: number;
  bp_diastolic: number;
  pallor: 'None' | 'Mild' | 'Moderate' | 'Severe';
  pedal_edema: number;
  fundal_height_cm: number | null;
  fetal_heart_rate: number | null;
  fetal_movements: 'Not Felt Yet' | 'Active' | 'Reduced' | 'Absent';
  hb_level: number | null;
  urine_protein: string;
  urine_sugar: string;
  blood_glucose: number | null;
  blood_group_rh: string | null;
  hiv_status: string;
  vdrl_status: string;
  hbsag_status: string;
  td_dose_given: string;
  ifa_tablets_given: number;
  calcium_tablets_given: number;
  danger_signs_counseled: number;
  birth_plan_ready: number;
  high_risk_detected: number;
  high_risk_reasons: string | null;
  recorded_by: string;
  notes: string | null;
  next_anc_date: string | null;
}

export interface RealAncMother {
  id: string;
  name: string;
  age: number;
  week: number;
  lmp: string;
  edd: string;
  gravida: number;
  parity: number;
  husbandName: string;
  phone: string;
  bloodGroup: string;
  hbLevel: number;
  bp: string;
  weight: number;
  heightCm: number;
  glucoseLevel: number;
  riskLevel: 'green' | 'yellow' | 'red';
  riskScore: number;
  riskReasons: string[];
  aiRiskExplanation: string;
  assignedAshaId: string;
  assignedAshaName: string;
  assignedDoctor: string;
  nearestHospital: string;
  nextVisitDate: string;
  visitStatus: AncVisitStatus;
  ancVisitsCompleted: number;
  ttDoses: number;
  ifaTabletsGiven: number;
  mcpCardNumber: string;
  hivStatus: string;
  vdrlStatus: string;
  hbsagStatus: string;
  lastCheckIn: string;
  complianceRate: number;
  village: string;
  district: string;
  address: string;
  isPreseeded: boolean;
}

export interface RealAshaWorker {
  id: string;
  username: string;
  name: string;
  phone: string;
  workerId: string;
  region: string;
  sector: string;
  village: string;
}

export interface RealDoctorOption {
  id: number;
  name: string;
  specialization: string;
  hospital_name: string;
  availability_status: string;
}

export interface NewAncCheckupInput {
  mother_id: number;
  visit_number: number;
  visit_stage: string;
  checkup_date: string;
  gestational_week: number;
  mcp_card_issued: boolean;
  weight_kg: number | '';
  height_cm: number | '';
  bp_systolic: number;
  bp_diastolic: number;
  pallor: 'None' | 'Mild' | 'Moderate' | 'Severe';
  pedal_edema: boolean;
  fundal_height_cm: number | '';
  fetal_heart_rate: number | '';
  fetal_movements: 'Not Felt Yet' | 'Active' | 'Reduced' | 'Absent';
  hb_level: number | '';
  urine_protein: 'Negative' | 'Trace' | '+1' | '+2' | '+3';
  urine_sugar: 'Negative' | 'Trace' | '+1' | '+2';
  blood_glucose: number | '';
  blood_group_rh: string;
  hiv_status: 'Non-Reactive' | 'Reactive' | 'Pending';
  vdrl_status: 'Non-Reactive' | 'Reactive' | 'Pending';
  hbsag_status: 'Negative' | 'Positive' | 'Pending';
  td_dose_given: 'None' | 'TT-1' | 'TT-2' | 'Booster';
  ifa_tablets_given: number;
  calcium_tablets_given: number;
  danger_signs_counseled: boolean;
  birth_plan_ready: boolean;
  recorded_by?: string;
  notes: string;
  next_anc_date: string;
  appointment_id?: number;
  danger_signs?: string[];
  symptom_notes?: string;
}

interface AncDataContextType {
  mothers: RealAncMother[];
  checkups: AncCheckupRecord[];
  ashaWorkers: RealAshaWorker[];
  doctors: RealDoctorOption[];
  appointments: AncAppointment[];
  reports: AncReport[];
  referrals: AncReferral[];
  messages: AncMessage[];
  todayStr: string;
  loading: boolean;
  refreshAncData: () => Promise<void>;
  recordAncCheckup: (payload: NewAncCheckupInput) => Promise<void>;
  assignAsha: (motherId: string, ashaId: string) => Promise<void>;
  addAppointment: (newApt: Omit<AncAppointment, 'id'>) => Promise<void>;
  updateAppointmentStatus: (id: string, status: AncAppointment['status']) => Promise<void>;
  rescheduleAppointment: (id: string, date: string, time: string) => Promise<void>;
  addReport: (newRep: Omit<AncReport, 'id'>) => Promise<void>;
  verifyReport: (id: string, doctorName: string) => Promise<void>;
  addReferral: (newRef: Omit<AncReferral, 'id' | 'timelineLogs' | 'timestamp'>) => Promise<void>;
  updateReferralStatus: (id: string, status: AncReferral['status'], logText: string) => Promise<void>;
  sendMessage: (ashaId: string, content: string) => Promise<void>;
  sendMotherReminder: (mother: RealAncMother, text: string) => Promise<void>;
}

const AncDataContext = createContext<AncDataContextType | undefined>(undefined);

function computeVisitStatus(nextAnc: string, todayStr: string): AncVisitStatus {
  if (!nextAnc || !/^\d{4}-\d{2}-\d{2}$/.test(nextAnc)) {
    return 'unscheduled';
  }
  if (nextAnc < todayStr) return 'overdue';
  const diffDays = Math.ceil(
    (new Date(nextAnc).getTime() - new Date(todayStr).getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays <= 7) return 'due_soon';
  return 'on_track';
}

function dbToAncMother(
  row: Record<string, unknown>,
  checkupsCountByMother: Map<number, number>,
  todayStr: string
): RealAncMother {
  const idNum = Number(row.id);
  const completedCount = Math.max(
    Number(row.anc_visits_completed || 0),
    checkupsCountByMother.get(idNum) || 0
  );
  const nextVisitDate = String(row.next_anc || '');
  const explanation = String(row.ai_risk_explanation || '');
  const reasons: string[] = [];
  if (explanation) reasons.push(explanation);
  else if (row.risk_level === 'red') reasons.push('High Risk - Requires Immediate Attention');
  else if (row.risk_level === 'yellow') reasons.push('Moderate Risk - Close Monitoring');

  return {
    id: String(row.id),
    name: String(row.name || ''),
    age: Number(row.age) || 0,
    week: Number(row.week) || 0,
    lmp: String(row.lmp || ''),
    edd: String(row.edd || ''),
    gravida: Number(row.gravida || 1),
    parity: Number(row.parity || 0),
    husbandName: String(row.husband_name || ''),
    phone: String(row.phone || ''),
    bloodGroup: String(row.blood_group || 'O+'),
    hbLevel: Number(row.hb_level) || 11.0,
    bp: String(row.bp || '120/80'),
    weight: Number(row.weight || 56),
    heightCm: Number(row.height_cm || 155),
    glucoseLevel: Number(row.glucose_level) || 90,
    riskLevel: (row.risk_level as 'green' | 'yellow' | 'red') || 'green',
    riskScore: Number(row.risk_score || 10),
    riskReasons: reasons,
    aiRiskExplanation: explanation,
    assignedAshaId: String(row.assigned_asha_id || ''),
    assignedAshaName: String(row.assigned_asha_name || ''),
    assignedDoctor: String(row.assigned_doctor || ''),
    nearestHospital: String(row.nearest_hospital || ''),
    nextVisitDate,
    visitStatus: computeVisitStatus(nextVisitDate, todayStr),
    ancVisitsCompleted: completedCount,
    ttDoses: Number(row.tt_doses || 0),
    ifaTabletsGiven: Number(row.ifa_tablets_given || 0),
    mcpCardNumber: String(row.mcp_card_number || `MCP-${String(row.id).padStart(5, '0')}`),
    hivStatus: String(row.hiv_status || 'Pending'),
    vdrlStatus: String(row.vdrl_status || 'Pending'),
    hbsagStatus: String(row.hbsag_status || 'Pending'),
    lastCheckIn: row.updated_at ? new Date(String(row.updated_at)).toLocaleDateString('en-IN') : '',
    complianceRate: Number(row.compliance_rate) || 100,
    village: String(row.village || ''),
    district: String(row.district || ''),
    address: String(row.address || ''),
    isPreseeded: Boolean(row.is_preseeded),
  };
}

function dbToAppointment(row: Record<string, unknown>): AncAppointment {
  return {
    id: String(row.id),
    motherId: String(row.mother_id || ''),
    motherName: String(row.mother_name || ''),
    date: String(row.date || ''),
    time: String(row.time || ''),
    type: String(row.type || ''),
    assignedDoctor: String(row.assigned_doctor || ''),
    assignedAshaId: String(row.assigned_asha_id || ''),
    status: (row.status as 'scheduled' | 'completed' | 'overdue') || 'scheduled',
  };
}

function dbToReport(row: Record<string, unknown>): AncReport {
  return {
    id: String(row.id),
    motherId: String(row.mother_id || ''),
    motherName: String(row.mother_name || ''),
    category: (row.category as 'blood' | 'scan' | 'prescription') || 'blood',
    fileName: String(row.file_name || ''),
    fileSize: String(row.file_size || ''),
    date: String(row.date || ''),
    verified: Boolean(row.verified),
    verifiedBy: row.verified_by ? String(row.verified_by) : undefined,
    notes: row.notes ? String(row.notes) : undefined,
  };
}

function dbToReferral(row: Record<string, unknown>): AncReferral {
  const logs = Array.isArray(row.timelineLogs)
    ? (row.timelineLogs as { time: string; text: string }[])
    : [];
  return {
    id: String(row.id),
    motherId: String(row.mother_id || ''),
    motherName: String(row.mother_name || ''),
    reason: String(row.reason || ''),
    sourcePHC: String(row.source_phc || ''),
    targetHospital: String(row.target_hospital || ''),
    doctorInCharge: String(row.doctor_in_charge || ''),
    escortAshaId: String(row.escort_asha || ''),
    status: (row.status as 'initiated' | 'dispatched' | 'en_route' | 'admitted') || 'initiated',
    timestamp: String(row.created_at || ''),
    etaMinutes: Number(row.eta_minutes) || 0,
    timelineLogs: logs.map((l) => ({ time: String(l.time || ''), text: String(l.text || '') })),
  };
}

function dbToMessage(row: Record<string, unknown>): AncMessage {
  return {
    id: String(row.id),
    ashaId: String(row.recipient_type === 'asha' ? row.recipient_id : row.sender_id || ''),
    sender: (row.sender_type === 'asha' ? 'asha' : 'clinic') as 'clinic' | 'asha',
    content: String(row.content || ''),
    timestamp: String(row.created_at || '').slice(11, 16) || '',
    read: Boolean(row.read),
  };
}

export function AncDataProvider({ children }: { children: React.ReactNode }) {
  const [mothers, setMothers] = useState<RealAncMother[]>([]);
  const [checkups, setCheckups] = useState<AncCheckupRecord[]>([]);
  const [ashaWorkers, setAshaWorkers] = useState<RealAshaWorker[]>([]);
  const [doctors, setDoctors] = useState<RealDoctorOption[]>([]);
  const [appointments, setAppointments] = useState<AncAppointment[]>([]);
  const [reports, setReports] = useState<AncReport[]>([]);
  const [referrals, setReferrals] = useState<AncReferral[]>([]);
  const [messages, setMessages] = useState<AncMessage[]>([]);
  const [todayStr, setTodayStr] = useState<string>(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshAncData = useCallback(async () => {
    try {
      const res = await fetch('/api/anc/overview', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const today = String(data.today || new Date().toISOString().split('T')[0]);
      setTodayStr(today);

      const checkupRows: AncCheckupRecord[] = data.checkups || [];
      setCheckups(checkupRows);

      const countsByMother = new Map<number, number>();
      for (const c of checkupRows) {
        countsByMother.set(Number(c.mother_id), (countsByMother.get(Number(c.mother_id)) || 0) + 1);
      }

      setMothers(
        (data.mothers || []).map((r: Record<string, unknown>) =>
          dbToAncMother(r, countsByMother, today)
        )
      );

      setAshaWorkers(
        (data.ashaWorkers || []).map((w: Record<string, unknown>) => ({
          id: String(w.worker_id || w.id),
          username: String(w.username || ''),
          name: String(w.name || ''),
          phone: String(w.phone || ''),
          workerId: String(w.worker_id || `ASHA-${w.id}`),
          region: String(w.region || ''),
          sector: String(w.sector || ''),
          village: String(w.assigned_village || w.region || ''),
        }))
      );

      setDoctors(data.doctors || []);
      setAppointments((data.appointments || []).map(dbToAppointment));
      setReports((data.reports || []).map(dbToReport));
      setReferrals((data.referrals || []).map(dbToReferral));
      setMessages((data.messages || []).map(dbToMessage));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAncData();
  }, [refreshAncData]);

  const recordAncCheckup = useCallback(
    async (payload: NewAncCheckupInput) => {
      const res = await fetch('/api/anc/checkups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to save ANC checkup');
      }
      await refreshAncData();
    },
    [refreshAncData]
  );

  const assignAsha = useCallback(
    async (motherId: string, ashaId: string) => {
      const worker = ashaWorkers.find((w) => w.id === ashaId || w.workerId === ashaId);
      await fetch(`/api/mothers/${motherId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assigned_asha_id: ashaId,
          assigned_asha_name: worker?.name || ashaId,
        }),
      });
      await refreshAncData();
    },
    [ashaWorkers, refreshAncData]
  );

  const addAppointment = useCallback(
    async (newApt: Omit<AncAppointment, 'id'>) => {
      await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mother_id: Number(newApt.motherId) || null,
          mother_name: newApt.motherName,
          date: newApt.date,
          time: newApt.time,
          type: newApt.type,
          assigned_doctor: newApt.assignedDoctor,
          assigned_asha_id: newApt.assignedAshaId,
          status: newApt.status || 'scheduled',
        }),
      });
      // Update mother's next_anc date as well
      if (newApt.motherId && newApt.date) {
        await fetch(`/api/mothers/${newApt.motherId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ next_anc: newApt.date }),
        });
      }
      await refreshAncData();
    },
    [refreshAncData]
  );

  const updateAppointmentStatus = useCallback(
    async (id: string, status: AncAppointment['status']) => {
      await fetch('/api/appointments', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), status }),
      });
      await refreshAncData();
    },
    [refreshAncData]
  );

  const rescheduleAppointment = useCallback(
    async (id: string, date: string, time: string) => {
      await fetch('/api/appointments', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), date, time, status: 'scheduled' }),
      });
      await refreshAncData();
    },
    [refreshAncData]
  );

  const addReport = useCallback(
    async (newRep: Omit<AncReport, 'id'>) => {
      await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mother_id: Number(newRep.motherId) || null,
          mother_name: newRep.motherName,
          category: newRep.category,
          file_name: newRep.fileName,
          file_size: newRep.fileSize,
          date: newRep.date,
          verified: newRep.verified,
          notes: newRep.notes,
        }),
      });
      await refreshAncData();
    },
    [refreshAncData]
  );

  const verifyReport = useCallback(
    async (id: string, doctorName: string) => {
      await fetch('/api/reports', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), verified: true, verified_by: doctorName, status: 'approved' }),
      });
      await refreshAncData();
    },
    [refreshAncData]
  );

  const addReferral = useCallback(
    async (newRef: Omit<AncReferral, 'id' | 'timelineLogs' | 'timestamp'>) => {
      await fetch('/api/referrals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mother_id: Number(newRef.motherId) || null,
          mother_name: newRef.motherName,
          reason: newRef.reason,
          source_phc: newRef.sourcePHC,
          target_hospital: newRef.targetHospital,
          doctor_in_charge: newRef.doctorInCharge,
          escort_asha: newRef.escortAshaId,
          status: newRef.status,
          eta_minutes: newRef.etaMinutes,
        }),
      });
      await refreshAncData();
    },
    [refreshAncData]
  );

  const updateReferralStatus = useCallback(
    async (id: string, status: AncReferral['status'], logText: string) => {
      await fetch('/api/referrals', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Number(id), status, log_text: logText }),
      });
      await refreshAncData();
    },
    [refreshAncData]
  );

  const sendMessage = useCallback(
    async (ashaId: string, content: string) => {
      const worker = ashaWorkers.find((w) => w.id === ashaId || w.workerId === ashaId);
      await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender_type: 'anc',
          sender_id: 'anc1',
          recipient_id: ashaId,
          recipient_name: worker?.name || 'ASHA Worker',
          recipient_type: 'asha',
          content,
          module: 'anc',
        }),
      });
      await refreshAncData();
    },
    [ashaWorkers, refreshAncData]
  );

  const sendMotherReminder = useCallback(
    async (mother: RealAncMother, text: string) => {
      await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender_type: 'anc',
          sender_id: 'anc_center',
          recipient_id: mother.assignedAshaId || mother.id,
          recipient_name: mother.name,
          recipient_type: 'mother',
          content: text,
          module: 'anc',
        }),
      });
      await refreshAncData();
    },
    [refreshAncData]
  );

  return (
    <AncDataContext.Provider
      value={{
        mothers,
        checkups,
        ashaWorkers,
        doctors,
        appointments,
        reports,
        referrals,
        messages,
        todayStr,
        loading,
        refreshAncData,
        recordAncCheckup,
        assignAsha,
        addAppointment,
        updateAppointmentStatus,
        rescheduleAppointment,
        addReport,
        verifyReport,
        addReferral,
        updateReferralStatus,
        sendMessage,
        sendMotherReminder,
      }}
    >
      {children}
    </AncDataContext.Provider>
  );
}

export function useAncData() {
  const context = useContext(AncDataContext);
  if (!context) {
    throw new Error('useAncData must be used within an AncDataProvider');
  }
  return context;
}
