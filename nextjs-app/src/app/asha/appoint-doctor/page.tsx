'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Stethoscope,
  Building2,
  MapPin,
  Phone,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Search,
  UserCheck,
  Navigation
} from 'lucide-react';
import { useOffline } from '../components/OfflineContext';

interface MotherReferralRow {
  id: number;
  name: string;
  age: number;
  week: number;
  village: string;
  address: string;
  risk_level: 'red' | 'yellow' | 'green';
  risk_score: number;
  bp: string;
  hb_level: number;
  glucose_level: number;
  existing_conditions: string;
  ai_risk_explanation: string;
  assigned_doctor_id: number | null;
  assigned_doctor: string;
  nearest_hospital: string;
  consultation_status: string | null;
  doctor_name_linked: string | null;
  nearby_hospital_count: number;
}

interface NearbyHospitalRow {
  id: number;
  hospital_name: string;
  address: string;
  facility_type: string;
  distance_km: number;
  source: string;
  matched_doctor_id: number | null;
  matched_doctor_name: string | null;
  matched_doctor_specialization: string | null;
}

interface DoctorOption {
  id: number;
  name: string;
  specialization: string;
  gender: 'female' | 'male' | 'other';
  hospital_name: string;
  hospital_address: string;
  contact_number: string;
  availability_status: string;
  distance_km: number | null;
  matches_nearby_hospital: boolean;
}

function severityBadge(risk: string) {
  if (risk === 'red') {
    return (
      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200 uppercase">
        Critical / High Risk
      </span>
    );
  }
  if (risk === 'yellow') {
    return (
      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 uppercase">
        Moderate
      </span>
    );
  }
  return (
    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 uppercase">
      Normal
    </span>
  );
}

function AppointDoctorContent() {
  const searchParams = useSearchParams();
  const { refreshMothers } = useOffline();

  const [mothers, setMothers] = useState<MotherReferralRow[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedMotherId, setSelectedMotherId] = useState<number | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [selectedMother, setSelectedMother] = useState<MotherReferralRow | null>(null);
  const [nearbyHospitals, setNearbyHospitals] = useState<NearbyHospitalRow[]>([]);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);

  const [selectedDoctorId, setSelectedDoctorId] = useState<number | null>(null);
  const [selectedHospitalName, setSelectedHospitalName] = useState<string>('');
  const [urgency, setUrgency] = useState<'critical' | 'high' | 'moderate' | 'routine'>('routine');
  const [referralNotes, setReferralNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadMothersList = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch('/api/asha/doctors', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setMothers(data.mothers || []);
      }
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadMotherRecommendation = useCallback(async (motherId: number) => {
    setSelectedMotherId(motherId);
    setLoadingDetail(true);
    setSuccessMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/asha/doctors?motherId=${motherId}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const m: MotherReferralRow = data.mother;
        setSelectedMother(m);
        setNearbyHospitals(data.nearbyHospitals || []);
        const docs: DoctorOption[] = data.doctors || [];
        setDoctors(docs);

        // Preselect currently assigned doctor or top recommended female gynecologist
        const hospitalsList: NearbyHospitalRow[] = data.nearbyHospitals || [];
        const initialDocId = m.assigned_doctor_id || docs[0]?.id || null;
        setSelectedDoctorId(initialDocId);
        const initialDoc = docs.find((d) => d.id === initialDocId);
        setSelectedHospitalName(
          hospitalsList[0]?.hospital_name || initialDoc?.hospital_name || ''
        );

        setUrgency(
          m.risk_level === 'red' ? 'critical' : m.risk_level === 'yellow' ? 'high' : 'routine'
        );
        setReferralNotes(
          m.ai_risk_explanation ||
            `ANC OB-GYN consultation for ${m.name} (Week ${m.week}, BP ${m.bp || '120/80'}, Hb ${m.hb_level} g/dL).`
        );
      }
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    loadMothersList();
  }, [loadMothersList]);

  useEffect(() => {
    const paramId = searchParams.get('motherId');
    if (paramId) {
      const num = Number(paramId);
      if (!isNaN(num) && num > 0) {
        loadMotherRecommendation(num);
      }
    }
  }, [searchParams, loadMotherRecommendation]);

  const handleAppointDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMother || !selectedDoctorId) {
      setErrorMsg('Please select a gynecologist/doctor to appoint.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const docObj = doctors.find((d) => d.id === selectedDoctorId);
      const hospObj = nearbyHospitals.find((h) => h.hospital_name === selectedHospitalName);
      const res = await fetch('/api/asha/doctors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mother_id: selectedMother.id,
          doctor_id: selectedDoctorId,
          hospital_name: selectedHospitalName || docObj?.hospital_name,
          distance_km: hospObj?.distance_km ?? docObj?.distance_km ?? null,
          urgency,
          referral_notes: referralNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to appoint doctor');
      }

      setSuccessMsg(
        `Appointed ${docObj?.name || 'Doctor'} (${selectedHospitalName || docObj?.hospital_name}) for ${selectedMother.name}.`
      );
      await Promise.all([loadMothersList(), refreshMothers(), loadMotherRecommendation(selectedMother.id)]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Appointment failed');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredMothers = mothers.filter(
    (m) =>
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.village || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.assigned_doctor || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT: Mothers List */}
      <div className="lg:col-span-5 bg-white border border-[#C8877A]/15 rounded-3xl p-5 shadow-sm space-y-4">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#2A1525] flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-[#C8877A]" />
            <span>Mothers Needing OB-GYN Care</span>
          </h3>
          <p className="text-xs text-[#8A7A82] mt-0.5">
            Select a mother to view nearby maternity hospitals and appoint a gynecologist.
          </p>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#8A7A82] absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search mother, village, or doctor..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8] text-xs focus:outline-none focus:border-[#C8877A]"
          />
        </div>

        {loadingList ? (
          <div className="py-12 flex justify-center items-center gap-2 text-xs text-[#8A7A82]">
            <Loader2 className="w-4 h-4 animate-spin text-[#C8877A]" /> Loading mothers...
          </div>
        ) : filteredMothers.length === 0 ? (
          <p className="text-xs text-[#8A7A82] text-center py-8">No mothers match your search.</p>
        ) : (
          <div className="space-y-2.5 max-h-[650px] overflow-y-auto pr-1">
            {filteredMothers.map((m) => {
              const isSelected = selectedMotherId === m.id;
              const assignedName = m.doctor_name_linked || m.assigned_doctor;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => loadMotherRecommendation(m.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                    isSelected
                      ? 'bg-[#2A1525] text-white border-[#2A1525] shadow-md'
                      : 'bg-[#FEFAF8] hover:bg-[#F5E8E6]/50 text-[#2A1525] border-[#C8877A]/15'
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <h4 className="font-bold text-sm">{m.name}</h4>
                      <p className={`text-[11px] ${isSelected ? 'text-[#D8A48F]' : 'text-[#8A7A82]'}`}>
                        Week {m.week} • {m.village || 'Area N/A'} • BP {m.bp || '120/80'} • Hb {m.hb_level} g/dL
                      </p>
                    </div>
                    {severityBadge(m.risk_level)}
                  </div>

                  <p className={`text-[11px] line-clamp-2 ${isSelected ? 'text-white/80' : 'text-[#2A1525]/75'}`}>
                    {m.existing_conditions && m.existing_conditions !== 'None'
                      ? `Condition: ${m.existing_conditions}`
                      : m.ai_risk_explanation || 'Routine antenatal care follow-up'}
                  </p>

                  <div className="flex items-center justify-between pt-1">
                    {assignedName ? (
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                          isSelected
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        <UserCheck className="w-3 h-3" /> Assigned to {assignedName}
                      </span>
                    ) : (
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                          isSelected ? 'bg-white/10 text-amber-200' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        Unassigned
                      </span>
                    )}
                    {m.nearby_hospital_count > 0 && (
                      <span className={`text-[10px] ${isSelected ? 'text-[#D8A48F]' : 'text-[#8A7A82]'}`}>
                        {m.nearby_hospital_count} nearby hospitals
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* RIGHT: Mother Selection & Nearby Hospital + Gynecologist Recommendation Panel */}
      <div className="lg:col-span-7 bg-white border border-[#C8877A]/15 rounded-3xl p-6 shadow-sm">
        {!selectedMotherId ? (
          <div className="py-20 text-center space-y-2">
            <Stethoscope className="w-10 h-10 text-[#C8877A]/50 mx-auto" />
            <h3 className="font-serif text-lg font-bold text-[#2A1525]">
              Select a Mother from the List
            </h3>
            <p className="text-xs text-[#8A7A82] max-w-md mx-auto">
              Click any mother on the left to inspect her pre-calculated nearby maternity hospitals
              (within ~5 km) and recommend/appoint a gynecologist.
            </p>
          </div>
        ) : loadingDetail ? (
          <div className="py-20 flex justify-center items-center gap-2 text-xs text-[#8A7A82]">
            <Loader2 className="w-5 h-5 animate-spin text-[#C8877A]" /> Loading nearby maternity hospitals & doctors...
          </div>
        ) : selectedMother ? (
          <form onSubmit={handleAppointDoctor} className="space-y-6">
            {successMsg && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-2xl text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}
            {errorMsg && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-2xl text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Mother Clinical Summary Header */}
            <div className="bg-[#FEFAF8] border border-[#C8877A]/20 rounded-2xl p-4 space-y-2">
              <div className="flex flex-wrap justify-between items-start gap-2">
                <div>
                  <h3 className="font-serif text-xl font-bold text-[#2A1525]">
                    {selectedMother.name}{' '}
                    <span className="text-xs font-sans font-normal text-[#8A7A82]">
                      (Age {selectedMother.age} • Week {selectedMother.week})
                    </span>
                  </h3>
                  <p className="text-xs text-[#8A7A82] flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C8877A]" />
                    {selectedMother.address || selectedMother.village || 'Address not recorded'}
                  </p>
                </div>
                {severityBadge(selectedMother.risk_level)}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 text-xs">
                <div className="bg-white rounded-xl p-2 border border-[#C8877A]/10">
                  <span className="text-[10px] text-[#8A7A82] block">Blood Pressure</span>
                  <span className="font-mono font-bold">{selectedMother.bp || '120/80'}</span>
                </div>
                <div className="bg-white rounded-xl p-2 border border-[#C8877A]/10">
                  <span className="text-[10px] text-[#8A7A82] block">Hemoglobin</span>
                  <span className="font-mono font-bold">{selectedMother.hb_level} g/dL</span>
                </div>
                <div className="bg-white rounded-xl p-2 border border-[#C8877A]/10">
                  <span className="text-[10px] text-[#8A7A82] block">Condition</span>
                  <span className="font-semibold truncate block">
                    {selectedMother.existing_conditions || 'Standard ANC'}
                  </span>
                </div>
              </div>
            </div>

            {/* 1. Nearby Maternity Hospitals (within ~5 km) */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#8A7A82] flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#C8877A]" />
                Nearby Maternity Hospitals & Nursing Homes ({nearbyHospitals.length})
              </h4>

              {nearbyHospitals.length === 0 ? (
                <p className="text-xs text-[#8A7A82] bg-[#FEFAF8] p-3 rounded-xl border border-[#C8877A]/10">
                  No GPS coordinates saved for this mother yet. Showing available regional gynecologists below.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {nearbyHospitals.map((h) => {
                    const isPicked = selectedHospitalName === h.hospital_name;
                    return (
                      <div
                        key={h.id}
                        onClick={() => {
                          setSelectedHospitalName(h.hospital_name);
                          if (h.matched_doctor_id) setSelectedDoctorId(h.matched_doctor_id);
                        }}
                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
                          isPicked
                            ? 'bg-[#F5E8E6]/70 border-[#C8877A] shadow-sm'
                            : 'bg-[#FEFAF8] border-[#C8877A]/15 hover:border-[#C8877A]/40'
                        }`}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <p className="text-xs font-bold text-[#2A1525] leading-snug">
                            {h.hospital_name}
                          </p>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white text-[#C8877A] border border-[#C8877A]/20 shrink-0 flex items-center gap-0.5">
                            <Navigation className="w-2.5 h-2.5" /> {h.distance_km} km
                          </span>
                        </div>
                        <p className="text-[10px] text-[#8A7A82] line-clamp-1">{h.facility_type}</p>
                        {h.address && <p className="text-[10px] text-[#8A7A82] line-clamp-1">{h.address}</p>}
                        {h.matched_doctor_name && (
                          <p className="text-[10px] font-semibold text-emerald-700 pt-0.5">
                            Partner OB-GYN: {h.matched_doctor_name}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Select Female Gynecologist / Doctor */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#8A7A82] flex items-center gap-1.5">
                <Stethoscope className="w-4 h-4 text-[#C8877A]" />
                Select Gynecologist / Obstetrician ({doctors.length})
              </h4>

              <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                {doctors.map((doc) => {
                  const chosen = selectedDoctorId === doc.id;
                  return (
                    <label
                      key={doc.id}
                      onClick={() => {
                        setSelectedDoctorId(doc.id);
                        setSelectedHospitalName(doc.hospital_name);
                      }}
                      className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        chosen
                          ? 'bg-[#2A1525] text-white border-[#2A1525]'
                          : 'bg-[#FEFAF8] hover:bg-[#F5E8E6]/40 text-[#2A1525] border-[#C8877A]/15'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="radio"
                          name="selectedDoctor"
                          checked={chosen}
                          onChange={() => {
                            setSelectedDoctorId(doc.id);
                            setSelectedHospitalName(doc.hospital_name);
                          }}
                          className="mt-1 accent-[#C8877A]"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold">{doc.name}</span>
                            {doc.gender === 'female' && (
                              <span
                                className={`text-[9px] px-2 py-0.5 rounded-full font-semibold ${
                                  chosen ? 'bg-[#C8877A] text-white' : 'bg-pink-100 text-pink-700'
                                }`}
                              >
                                Female OB-GYN
                              </span>
                            )}
                            {doc.matches_nearby_hospital && (
                              <span
                                className={`text-[9px] px-2 py-0.5 rounded-full font-semibold ${
                                  chosen ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-700'
                                }`}
                              >
                                Nearby Match
                              </span>
                            )}
                          </div>
                          <p className={`text-[11px] ${chosen ? 'text-[#D8A48F]' : 'text-[#8A7A82]'}`}>
                            {doc.specialization} • {doc.hospital_name}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        {doc.distance_km != null && (
                          <span className="text-xs font-mono font-bold block">{doc.distance_km} km</span>
                        )}
                        <span className={`text-[10px] flex items-center gap-1 justify-end ${chosen ? 'text-white/70' : 'text-[#8A7A82]'}`}>
                          <Phone className="w-2.5 h-2.5" /> {doc.contact_number}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* 3. Urgency & Referral Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Referral Urgency</span>
                <select
                  value={urgency}
                  onChange={(e) =>
                    setUrgency(e.target.value as 'critical' | 'high' | 'moderate' | 'routine')
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                >
                  <option value="critical">Critical (Immediate)</option>
                  <option value="high">High Priority</option>
                  <option value="moderate">Moderate</option>
                  <option value="routine">Routine ANC</option>
                </select>
              </label>

              <label className="sm:col-span-2 space-y-1">
                <span className="font-semibold text-[#8A7A82]">ASHA Referral Note for Doctor</span>
                <input
                  type="text"
                  value={referralNotes}
                  onChange={(e) => setReferralNotes(e.target.value)}
                  placeholder="Describe symptoms, BP/Hb trend, or reason for referral..."
                  className="w-full px-3 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting || !selectedDoctorId}
              className="w-full py-3 rounded-2xl bg-[#C8877A] hover:bg-[#b57366] text-white text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Stethoscope className="w-4 h-4" />
              )}
              <span>{submitting ? 'Appointing Doctor...' : 'Appoint Doctor & Send Referral'}</span>
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}

export default function AppointDoctorPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-xs text-[#8A7A82]">Loading doctor appointment console...</div>}>
      <AppointDoctorContent />
    </Suspense>
  );
}
