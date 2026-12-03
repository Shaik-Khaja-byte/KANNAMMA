'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import {
  DoctorPatient,
  DoctorReport,
  DoctorPrescription,
  DoctorReferral,
  DoctorConsultation,
  DoctorMessage,
} from '../data';

export interface DoctorProfile {
  id: number | null;
  user_id: number;
  name: string;
  specialization: string;
  gender: 'female' | 'male' | 'other';
  hospital_name: string;
  hospital_address: string;
  contact_number: string;
  availability_status: string;
}

export interface AssignedMotherVisit {
  id: number;
  visit_date: string;
  visit_time: string;
  visit_type: string;
  status: string;
  bp_logged: string | null;
  weight_logged: number | null;
  hb_logged: number | null;
  ifa_given: number;
  tt_given: number;
  notes: string | null;
}

export interface LongitudinalVitalRow {
  id: number;
  recorded_date: string;
  gestational_week: number;
  systolic: number;
  diastolic: number;
  hb_level: number | null;
  weight: number | null;
  fhr: number | null;
  spo2: number;
  glucose: number | null;
  source: 'baseline' | 'home_visit' | 'consultation' | 'seeded_history';
  notes: string | null;
}

export interface AssignedMotherRecord {
  assignment_id: number;
  doctor_id: number;
  mother_id: number;
  asha_name: string | null;
  referral_hospital: string;
  distance_km: number | null;
  urgency: 'critical' | 'high' | 'moderate' | 'routine';
  referral_notes: string | null;
  consultation_status: 'pending' | 'in_review' | 'scheduled' | 'completed' | 'admitted';
  doctor_remarks: string | null;
  appointed_at: string;
  name: string;
  age: number;
  week: number;
  husband_name: string | null;
  phone: string | null;
  address: string | null;
  village: string | null;
  district: string | null;
  blood_group: string | null;
  hb_level: number;
  bp: string | null;
  weight: number | null;
  glucose_level: number | null;
  gravida: number;
  parity: number;
  lmp: string | null;
  edd: string | null;
  existing_conditions: string | null;
  risk_level: 'red' | 'yellow' | 'green';
  risk_score: number;
  ai_risk_explanation: string | null;
  doctor_notes: string | null;
  ifa_tablets_given: number;
  tt_doses: number;
  anc_visits_completed: number;
  next_anc: string | null;
  is_preseeded: number;
  danger_signs?: string | null;
  symptom_notes?: string | null;
  previous_complications?: string | null;
  ifa_adherence?: string | null;
  labs_pending?: number;
  risk_breakdown_json?: string | null;
  rag_assessment_json?: string | null;
  visits: AssignedMotherVisit[];
  vitalsHistory: LongitudinalVitalRow[];
}

export interface ConsultationVitalsInput {
  bp?: string;
  hb_level?: number;
  weight?: number;
  fhr?: number;
  glucose?: number;
  gestational_week?: number;
}

interface DoctorDataContextType {
  doctorProfile: DoctorProfile | null;
  assignedPatients: AssignedMotherRecord[];
  loadingPatients: boolean;
  patients: DoctorPatient[];
  reports: DoctorReport[];
  prescriptions: DoctorPrescription[];
  referrals: DoctorReferral[];
  consultations: DoctorConsultation[];
  messages: DoctorMessage[];
  refreshDoctorData: () => Promise<void>;
  rerunClinicalRag: (motherId: number, doctorNotes?: string) => Promise<void>;
  updateAssignmentStatus: (
    assignmentId: number,
    consultationStatus: AssignedMotherRecord['consultation_status'],
    doctorRemarks: string,
    vitals?: ConsultationVitalsInput
  ) => Promise<void>;
  verifyReport: (reportId: string, status: 'approved' | 'rejected', notes?: string) => void;
  createLabReport: (patientId: string, category: 'blood' | 'scan' | 'prescription', fileName: string, notes?: string) => Promise<void>;
  addPrescription: (
    patientId: string,
    medicines: { name: string; dosage: string; duration: string; instructions: string }[],
    dietNotes?: string
  ) => void;
  addConsultationNote: (
    patientId: string,
    text: string,
    lang: string,
    voice: boolean,
    recommendations: string,
    followUpWeeks: number
  ) => void;
  addObservation: (patientId: string, text: string) => void;
  triggerEmergencySOS: (patientId: string, reason: string, targetHospital: string) => void;
  updateReferralStatus: (
    referralId: string,
    status: 'initiated' | 'dispatched' | 'en_route' | 'admitted',
    logText?: string
  ) => void;
  sendMessage: (recipientId: string, recipientName: string, recipientType: 'asha' | 'anc', content: string) => void;
}

const DoctorDataContext = createContext<DoctorDataContextType | undefined>(undefined);

function assignedToDoctorPatient(a: AssignedMotherRecord): DoctorPatient {
  const wk = Number(a.week || 0);
  const trimester = wk <= 12 ? 1 : wk <= 27 ? 2 : 3;
  const reasons: string[] = [];
  if (a.existing_conditions && a.existing_conditions !== 'None') {
    reasons.push(a.existing_conditions);
  }
  if (a.ai_risk_explanation) {
    reasons.push(a.ai_risk_explanation);
  }

  const realHistory = Array.isArray(a.vitalsHistory) && a.vitalsHistory.length > 0
    ? a.vitalsHistory.map((v) => ({
        date: `Wk ${v.gestational_week} (${v.recorded_date})`,
        systolic: Number(v.systolic),
        diastolic: Number(v.diastolic),
        spo2: Number(v.spo2 || 98),
        fhr: Number(v.fhr || 140),
        weight: Number(v.weight || a.weight || 58),
      }))
    : (() => {
        const [sysStr, diaStr] = String(a.bp || '120/80').split('/');
        return [
          {
            date: `Wk ${wk} (Baseline)`,
            systolic: parseInt(sysStr, 10) || 120,
            diastolic: parseInt(diaStr, 10) || 80,
            spo2: 98,
            fhr: 140,
            weight: Number(a.weight || 58),
          },
        ];
      })();

  return {
    id: String(a.mother_id),
    name: a.name,
    age: a.age,
    week: wk,
    trimester,
    husbandName: a.husband_name || '',
    phone: a.phone || '',
    bloodGroup: a.blood_group || 'O+',
    village: a.village || '',
    district: a.district || '',
    address: a.address || '',
    riskLevel: a.risk_level || 'green',
    riskReasons: reasons,
    assignedAshaName: a.asha_name || 'ASHA Worker',
    assignedAshaPhone: '',
    nextVisitDate: a.next_anc || '',
    lastCheckIn: a.appointed_at ? new Date(a.appointed_at).toLocaleDateString('en-IN') : '',
    complianceRate: 90,
    vitalsHistory: realHistory,
    observations: a.doctor_remarks ? [a.doctor_remarks] : [],
    emergencyHistory: [],
  };
}

export const DoctorDataProvider = ({ children }: { children: ReactNode }) => {
  const [doctorProfile, setDoctorProfile] = useState<DoctorProfile | null>(null);
  const [assignedPatients, setAssignedPatients] = useState<AssignedMotherRecord[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [patients, setPatients] = useState<DoctorPatient[]>([]);
  const [reports, setReports] = useState<DoctorReport[]>([]);
  const [prescriptions, setPrescriptions] = useState<DoctorPrescription[]>([]);
  const [referrals, setReferrals] = useState<DoctorReferral[]>([]);
  const [consultations, setConsultations] = useState<DoctorConsultation[]>([]);
  const [messages, setMessages] = useState<DoctorMessage[]>([]);

  const refreshDoctorData = useCallback(async () => {
    setLoadingPatients(true);
    try {
      const [meRes, patRes, repsRes, prescRes, consRes, refsRes, msgsRes] = await Promise.all([
        fetch('/api/doctor/me', { cache: 'no-store' }),
        fetch('/api/doctor/patients', { cache: 'no-store' }),
        fetch('/api/reports', { cache: 'no-store' }),
        fetch('/api/prescriptions', { cache: 'no-store' }),
        fetch('/api/consultations', { cache: 'no-store' }),
        fetch('/api/referrals', { cache: 'no-store' }),
        fetch('/api/messages?module=doctor', { cache: 'no-store' }),
      ]);

      if (meRes.ok) {
        const meJson = await meRes.json();
        setDoctorProfile(meJson.doctor || null);
      }

      let isolatedMotherIds = new Set<string>();
      if (patRes.ok) {
        const patJson = await patRes.json();
        const list: AssignedMotherRecord[] = patJson.patients || [];
        setAssignedPatients(list);
        setPatients(list.map(assignedToDoctorPatient));
        isolatedMotherIds = new Set(list.map((p) => String(p.mother_id)));
      }

      if (repsRes.ok) {
        const data = await repsRes.json();
        setReports(
          (data as Record<string, unknown>[])
            .filter((r) => isolatedMotherIds.has(String(r.mother_id || r.patient_id || '')))
            .map((row) => ({
              id: String(row.id),
              patientId: String(row.mother_id || row.patient_id || ''),
              patientName: String(row.mother_name || row.patient_name || ''),
              category: (row.category as 'blood' | 'scan' | 'prescription') || 'blood',
              fileName: String(row.file_name || ''),
              fileSize: String(row.file_size || ''),
              date: String(row.date || ''),
              verified: Boolean(row.verified),
              verifiedBy: row.verified_by ? String(row.verified_by) : undefined,
              reviewerNotes: row.notes ? String(row.notes) : undefined,
              status: (row.status as 'approved' | 'rejected' | 'pending') || 'pending',
            }))
        );
      }

      if (prescRes.ok) {
        const data = await prescRes.json();
        setPrescriptions(
          (data as Record<string, unknown>[])
            .filter((r) => isolatedMotherIds.has(String(r.patient_id || '')))
            .map((row) => ({
              id: String(row.id),
              patientId: String(row.patient_id || ''),
              patientName: String(row.patient_name || ''),
              date: String(row.date || ''),
              medicines: Array.isArray(row.medicines) ? row.medicines : [],
              dietNotes: row.diet_notes ? String(row.diet_notes) : undefined,
              doctorSignature: String(row.doctor_signature || ''),
            }))
        );
      }

      if (consRes.ok) {
        const data = await consRes.json();
        setConsultations(
          (data as Record<string, unknown>[])
            .filter((r) => isolatedMotherIds.has(String(r.patient_id || '')))
            .map((row) => ({
              id: String(row.id),
              patientId: String(row.patient_id || ''),
              patientName: String(row.patient_name || ''),
              date: String(row.date || ''),
              notes: String(row.notes || ''),
              language: String(row.language || 'en'),
              voiceDictated: Boolean(row.voice_dictated),
              recommendations: String(row.recommendations || ''),
              followUpWeeks: Number(row.follow_up_weeks) || 0,
            }))
        );
      }

      if (refsRes.ok) {
        const data = await refsRes.json();
        setReferrals(
          (data as Record<string, unknown>[])
            .filter((r) => isolatedMotherIds.has(String(r.mother_id || r.patient_id || '')))
            .map((row) => ({
              id: String(row.id),
              patientId: String(row.mother_id || row.patient_id || ''),
              patientName: String(row.mother_name || row.patient_name || ''),
              reason: String(row.reason || ''),
              sourcePHC: String(row.source_phc || ''),
              targetHospital: String(row.target_hospital || ''),
              doctorInCharge: String(row.doctor_in_charge || ''),
              escortAshaName: String(row.escort_asha || ''),
              status: (row.status as 'initiated' | 'dispatched' | 'en_route' | 'admitted') || 'initiated',
              timestamp: String(row.created_at || ''),
              etaMinutes: Number(row.eta_minutes) || 0,
              timelineLogs: Array.isArray(row.timelineLogs) ? row.timelineLogs : [],
            }))
        );
      }

      if (msgsRes.ok) {
        const data = await msgsRes.json();
        setMessages(
          (data as Record<string, unknown>[]).map((row) => ({
            id: String(row.id),
            recipientId: String(row.recipient_id || ''),
            recipientName: String(row.recipient_name || ''),
            recipientType: (row.recipient_type as 'asha' | 'anc') || 'asha',
            sender: row.sender_type === 'doctor' ? 'doctor' : 'other',
            content: String(row.content || ''),
            timestamp: String(row.created_at || '').slice(11, 16) || '',
            read: Boolean(row.read),
          }))
        );
      }
    } finally {
      setLoadingPatients(false);
    }
  }, []);

  useEffect(() => {
    refreshDoctorData();
  }, [refreshDoctorData]);

  const updateAssignmentStatus = async (
    assignmentId: number,
    consultationStatus: AssignedMotherRecord['consultation_status'],
    doctorRemarks: string,
    vitals?: ConsultationVitalsInput
  ) => {
    const res = await fetch('/api/doctor/patients', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assignment_id: assignmentId,
        consultation_status: consultationStatus,
        doctor_remarks: doctorRemarks,
        ...(vitals || {}),
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update consultation status');
    }
    await refreshDoctorData();
  };

  const verifyReport = async (reportId: string, status: 'approved' | 'rejected', notes?: string) => {
    await fetch('/api/reports', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: Number(reportId),
        verified: status === 'approved',
        verified_by: doctorProfile?.name || 'Doctor',
        status,
        notes: notes || '',
      }),
    });
    setReports((prev) =>
      prev.map((rep) =>
        rep.id === reportId
          ? { ...rep, verified: true, verifiedBy: doctorProfile?.name || 'Doctor', status, reviewerNotes: notes }
          : rep
      )
    );
  };

  const createLabReport = async (
    patientId: string,
    category: 'blood' | 'scan' | 'prescription',
    fileName: string,
    notes?: string
  ) => {
    const patientName = patients.find((p) => p.id === patientId)?.name || 'Patient';
    await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mother_id: Number(patientId),
        mother_name: patientName,
        category,
        file_name: fileName,
        file_size: '1.2 MB',
        date: new Date().toISOString().split('T')[0],
        notes: notes || '',
        status: 'pending',
      }),
    });
    await refreshDoctorData();
  };

  const addPrescription = async (
    patientId: string,
    medicines: { name: string; dosage: string; duration: string; instructions: string }[],
    dietNotes?: string
  ) => {
    const patientName = patients.find((p) => p.id === patientId)?.name || 'Patient';
    const res = await fetch('/api/prescriptions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patient_id: Number(patientId) || null,
        patient_name: patientName,
        date: new Date().toISOString().split('T')[0],
        medicines,
        diet_notes: dietNotes || '',
        doctor_signature: doctorProfile?.name || 'Doctor',
      }),
    });
    if (res.ok) {
      await refreshDoctorData();
    }
  };

  const addConsultationNote = async (
    patientId: string,
    text: string,
    lang: string,
    voice: boolean,
    recommendations: string,
    followUpWeeks: number
  ) => {
    const patientName = patients.find((p) => p.id === patientId)?.name || 'Patient';
    const res = await fetch('/api/consultations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patient_id: Number(patientId) || null,
        patient_name: patientName,
        date: new Date().toISOString().split('T')[0],
        notes: text,
        language: lang,
        voice_dictated: voice,
        recommendations,
        follow_up_weeks: followUpWeeks,
      }),
    });
    if (res.ok) {
      await refreshDoctorData();
    }
  };

  const addObservation = (patientId: string, text: string) => {
    const patientName = patients.find((p) => p.id === patientId)?.name || 'Patient';
    setPatients((prev) =>
      prev.map((p) => (p.id === patientId ? { ...p, observations: [...p.observations, text] } : p))
    );
    fetch('/api/consultations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patient_id: Number(patientId) || null,
        patient_name: patientName,
        date: new Date().toISOString().split('T')[0],
        notes: text,
        language: 'en',
        voice_dictated: false,
        recommendations: '',
        follow_up_weeks: 2,
      }),
    }).catch(() => {});
  };

  const triggerEmergencySOS = async (patientId: string, reason: string, targetHospital: string) => {
    const patientName = patients.find((p) => p.id === patientId)?.name || 'Patient';
    await fetch('/api/referrals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mother_id: Number(patientId) || null,
        mother_name: patientName,
        reason,
        target_hospital: targetHospital || doctorProfile?.hospital_name || 'Referral Hospital',
        doctor_in_charge: doctorProfile?.name || 'Doctor',
        status: 'initiated',
      }),
    });
    await refreshDoctorData();
  };

  const updateReferralStatus = async (
    referralId: string,
    status: 'initiated' | 'dispatched' | 'en_route' | 'admitted',
    logText?: string
  ) => {
    await fetch('/api/referrals', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: Number(referralId), status, logText }),
    });
    await refreshDoctorData();
  };

  const sendMessage = async (
    recipientId: string,
    recipientName: string,
    recipientType: 'asha' | 'anc',
    content: string
  ) => {
    await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender_type: 'doctor',
        recipient_id: recipientId,
        recipient_name: recipientName,
        recipient_type: recipientType,
        content,
        module: 'doctor',
      }),
    });
    await refreshDoctorData();
  };

  const rerunClinicalRag = async (motherId: number, doctorNotes?: string) => {
    const res = await fetch('/api/doctor/rag', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ motherId, doctorNotes }),
    });
    if (!res.ok) {
      throw new Error('Failed to re-run Textbook RAG analysis');
    }
    await refreshDoctorData();
  };

  return (
    <DoctorDataContext.Provider
      value={{
        doctorProfile,
        assignedPatients,
        loadingPatients,
        patients,
        reports,
        prescriptions,
        referrals,
        consultations,
        messages,
        refreshDoctorData,
        rerunClinicalRag,
        updateAssignmentStatus,
        verifyReport,
        createLabReport,
        addPrescription,
        addConsultationNote,
        addObservation,
        triggerEmergencySOS,
        updateReferralStatus,
        sendMessage,
      }}
    >
      {children}
    </DoctorDataContext.Provider>
  );
};

export function useDoctorData() {
  const ctx = useContext(DoctorDataContext);
  if (!ctx) {
    throw new Error('useDoctorData must be used inside DoctorDataProvider');
  }
  return ctx;
}
