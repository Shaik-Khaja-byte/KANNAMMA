'use client';

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { Mother } from '../data';

export interface AshaWorkerProfile {
  id: number;
  username: string;
  name: string;
  phone: string;
  role: string;
  workerId: string;
  facilityCode: string;
  region: string;
  sector: string;
  assignedVillage: string;
  motherCount: number;
}

export type NewMotherInput = Omit<Mother, 'id' | 'lastSync' | 'updatedAt'>;

interface OfflineContextType {
  offlineMothers: Mother[];
  loadingMothers: boolean;
  mothersError: string | null;
  lastSyncedAt: string | null;
  isSyncing: boolean;
  ashaProfile: AshaWorkerProfile | null;
  refreshProfile: () => Promise<void>;
  refreshMothers: () => Promise<void>;
  addMotherOffline: (mother: NewMotherInput) => Promise<Mother>;
  updateMother: (id: string, updates: Record<string, unknown>) => Promise<Mother>;
  deleteMother: (id: string, reason?: string) => Promise<void>;
}

const OfflineContext = createContext<OfflineContextType>({
  offlineMothers: [],
  loadingMothers: true,
  mothersError: null,
  lastSyncedAt: null,
  isSyncing: false,
  ashaProfile: null,
  refreshProfile: async () => {},
  refreshMothers: async () => {},
  addMotherOffline: async () => ({} as Mother),
  updateMother: async () => ({} as Mother),
  deleteMother: async () => {},
});

export function dbRowToMother(row: Record<string, unknown>): Mother {
  return {
    id: String(row.id),
    name: String(row.name || ''),
    age: Number(row.age) || 0,
    week: Number(row.week) || 0,
    husbandName: String(row.husband_name || ''),
    phone: String(row.phone || ''),
    altPhone: String(row.alt_phone || ''),
    address: String(row.address || ''),
    village: String(row.village || ''),
    subCenter: row.sub_center ? String(row.sub_center) : '',
    hamlet: row.hamlet ? String(row.hamlet) : '',
    district: String(row.district || 'Bengaluru Rural'),
    latitude: row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null,
    longitude: row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null,
    aadhaar: String(row.aadhaar || ''),
    gravida: Number(row.gravida) || 1,
    parity: Number(row.parity) || 0,
    lmp: row.lmp ? String(row.lmp) : '',
    edd: row.edd ? String(row.edd) : '',
    existingConditions: row.existing_conditions ? String(row.existing_conditions) : 'None',
    bloodGroup: String(row.blood_group || 'O+'),
    hbLevel: Number(row.hb_level) || 11.0,
    weight: row.weight !== null && row.weight !== undefined ? Number(row.weight) : undefined,
    glucoseLevel: row.glucose_level !== null && row.glucose_level !== undefined ? Number(row.glucose_level) : undefined,
    riskLevel: (row.risk_level as 'green' | 'yellow' | 'red') || 'green',
    riskScore: Number(row.risk_score) || 10,
    missedCheckins: Number(row.missed_checkins) || 0,
    missedMedsCount: Number(row.missed_meds_count) || 0,
    ifaTabletsGiven: Number(row.ifa_tablets_given) || 0,
    ttDoses: Number(row.tt_doses) || 0,
    ancVisitsCompleted: Number(row.anc_visits_completed) || 0,
    lastSync: row.updated_at ? new Date(String(row.updated_at)).toLocaleString('en-IN') : 'Synced',
    nextANC: String(row.next_anc || ''),
    aiRiskExplanation: String(row.ai_risk_explanation || ''),
    doctorNotes: String(row.doctor_notes || ''),
    emergencyContact: String(row.emergency_contact || ''),
    nearestHospital: String(row.nearest_hospital || ''),
    assignedDoctor: String(row.assigned_doctor || ''),
    transportAvailable: Boolean(row.transport_available),
    bp: String(row.bp || '120/80'),
    prescriptions: String(row.prescriptions_text || '')
      .split(',')
      .map((p: string) => p.trim())
      .filter(Boolean),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const [offlineMothers, setOfflineMothers] = useState<Mother[]>([]);
  const [loadingMothers, setLoadingMothers] = useState(true);
  const [mothersError, setMothersError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [ashaProfile, setAshaProfile] = useState<AshaWorkerProfile | null>(null);

  const refreshProfile = useCallback(async () => {
    try {
      const res = await fetch('/api/asha/profile', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setAshaProfile(data);
      }
    } catch (err) {
      console.error('Failed to fetch ASHA profile:', err);
    }
  }, []);

  const refreshMothers = useCallback(async () => {
    setIsSyncing(true);
    setMothersError(null);
    try {
      const res = await fetch('/api/mothers', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`Server returned ${res.status}`);
      }
      const data = await res.json();
      const mothers = (data as Record<string, unknown>[]).map(dbRowToMother);
      setOfflineMothers(mothers);
      setLastSyncedAt(new Date().toISOString());
      setAshaProfile((prev) => (prev ? { ...prev, motherCount: mothers.length } : prev));
    } catch (err) {
      setMothersError(err instanceof Error ? err.message : 'Failed to load mothers from database');
    } finally {
      setLoadingMothers(false);
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
    refreshMothers();
  }, [refreshProfile, refreshMothers]);

  const addMotherOffline = useCallback(async (motherData: NewMotherInput): Promise<Mother> => {
    const res = await fetch('/api/mothers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: motherData.name,
        age: motherData.age,
        husband_name: motherData.husbandName,
        phone: motherData.phone,
        alt_phone: motherData.altPhone,
        address: motherData.address,
        village: motherData.village,
        sub_center: motherData.subCenter,
        hamlet: motherData.hamlet,
        district: motherData.district,
        latitude: motherData.latitude,
        longitude: motherData.longitude,
        aadhaar: motherData.aadhaar,
        week: motherData.week,
        gravida: motherData.gravida,
        parity: motherData.parity,
        lmp: motherData.lmp,
        edd: motherData.edd,
        existing_conditions: motherData.existingConditions,
        blood_group: motherData.bloodGroup,
        hb_level: motherData.hbLevel,
        weight: motherData.weight,
        glucose_level: motherData.glucoseLevel,
        risk_level: motherData.riskLevel,
        risk_score: motherData.riskScore,
        bp: motherData.bp,
        next_anc: motherData.nextANC,
        ifa_tablets_given: motherData.ifaTabletsGiven,
        tt_doses: motherData.ttDoses,
        anc_visits_completed: motherData.ancVisitsCompleted,
        ai_risk_explanation: motherData.aiRiskExplanation,
        emergency_contact: motherData.emergencyContact,
        nearest_hospital: motherData.nearestHospital,
        assigned_doctor: motherData.assignedDoctor,
        transport_available: motherData.transportAvailable,
        prescriptions_text: Array.isArray(motherData.prescriptions)
          ? motherData.prescriptions.join(', ')
          : motherData.prescriptions,
        missed_checkins: motherData.missedCheckins,
        missed_meds_count: motherData.missedMedsCount,
        danger_signs: motherData.dangerSigns || [],
        symptom_notes: motherData.symptomNotes || '',
        previous_complications: motherData.previousComplications || 'None',
        ifa_adherence: motherData.ifaAdherence || 'Taking regularly',
        labs_pending: Boolean(motherData.labsPending),
      }),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || 'Failed to register mother');
    }

    const newRow = await res.json();
    const newMother = dbRowToMother(newRow);
    setOfflineMothers((prev) => {
      const next = [newMother, ...prev];
      setAshaProfile((p) => (p ? { ...p, motherCount: next.length } : p));
      return next;
    });
    setLastSyncedAt(new Date().toISOString());
    return newMother;
  }, []);

  const updateMother = useCallback(async (id: string, updates: Record<string, unknown>): Promise<Mother> => {
    const res = await fetch(`/api/mothers/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || 'Failed to update mother');
    }
    const updatedRow = await res.json();
    const updatedMother = dbRowToMother(updatedRow);
    setOfflineMothers((prev) => prev.map((m) => (m.id === id ? updatedMother : m)));
    setLastSyncedAt(new Date().toISOString());
    return updatedMother;
  }, []);

  const deleteMother = useCallback(async (id: string, reason?: string): Promise<void> => {
    const res = await fetch(`/api/mothers/${id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: reason || 'Removed by ASHA worker' }),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || 'Failed to delete mother');
    }
    setOfflineMothers((prev) => {
      const next = prev.filter((m) => m.id !== id);
      setAshaProfile((p) => (p ? { ...p, motherCount: next.length } : p));
      return next;
    });
    setLastSyncedAt(new Date().toISOString());
  }, []);

  return (
    <OfflineContext.Provider
      value={{
        offlineMothers,
        loadingMothers,
        mothersError,
        lastSyncedAt,
        isSyncing,
        ashaProfile,
        refreshProfile,
        refreshMothers,
        addMotherOffline,
        updateMother,
        deleteMother,
      }}
    >
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline() {
  return useContext(OfflineContext);
}
