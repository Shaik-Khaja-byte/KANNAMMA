'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  User,
  HeartPulse,
  Baby,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Loader2
} from 'lucide-react';
import { useOffline } from '../components/OfflineContext';
import LocationPicker from '../components/LocationPicker';
import DangerSignSelector from '@/components/DangerSignSelector';
import { MATERNAL_DANGER_SIGNS } from '@/lib/clinicalRiskEngine';

function calculateEddAndWeek(lmp: string): { edd: string; week: number } {
  if (!lmp) return { edd: '', week: 20 };
  const lmpDate = new Date(lmp);
  if (isNaN(lmpDate.getTime())) return { edd: '', week: 20 };

  const eddDate = new Date(lmpDate);
  eddDate.setDate(eddDate.getDate() + 280);
  const edd = eddDate.toISOString().split('T')[0];

  const diffDays = Math.floor((Date.now() - lmpDate.getTime()) / (1000 * 60 * 60 * 24));
  const week = Math.max(1, Math.min(42, Math.floor(diffDays / 7) || 1));
  return { edd, week };
}

export default function AddMotherPage() {
  const router = useRouter();
  const { addMotherOffline } = useOffline();

  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMother, setSavedMother] = useState<{ id: string; name: string } | null>(null);

  const [form, setForm] = useState({
    name: '',
    age: 24,
    husbandName: '',
    phone: '',
    altPhone: '',
    address: '',
    village: '',
    subCenter: '',
    hamlet: '',
    district: 'Bengaluru Rural',
    latitude: null as number | null,
    longitude: null as number | null,
    aadhaar: '',
    lmp: '',
    edd: '',
    week: 20,
    gravida: 1,
    parity: 0,
    existingConditions: 'None',
    ancVisitsCompleted: 0,
    nextANC: '',
    bp: '120/80',
    hbLevel: 11.2,
    weight: 56,
    glucoseLevel: 95,
    bloodGroup: 'O+',
    ifaTabletsGiven: 30,
    ttDoses: 1,
    emergencyContact: '',
    nearestHospital: 'Ramapura PHC',
    assignedDoctor: 'Dr. Rehman',
    transportAvailable: true,
    prescriptions: 'IFA 60mg + Folic Acid 500mcg, Calcium 500mg',
    dangerSigns: [] as string[],
    symptomNotes: '',
    previousComplications: 'None',
    ifaAdherence: 'Taking regularly' as 'Taking regularly' | 'Irregular' | 'Not started',
    labsPending: false,
  });

  const handleLmpChange = (lmpVal: string) => {
    const { edd, week } = calculateEddAndWeek(lmpVal);
    setForm((prev) => ({ ...prev, lmp: lmpVal, edd, week }));
  };

  // Preview risk level from entered vitals & danger signs
  const [sysStr, diaStr] = form.bp.split('/');
  const systolic = parseInt(sysStr, 10) || 120;
  const diastolic = parseInt(diaStr, 10) || 80;
  const hasCriticalSymptom = form.dangerSigns.some(
    (label) => MATERNAL_DANGER_SIGNS.find((d) => d.label === label)?.severity === 'critical'
  );
  const previewRisk: 'green' | 'yellow' | 'red' =
    systolic >= 140 ||
    diastolic >= 90 ||
    hasCriticalSymptom ||
    (!form.labsPending && (form.hbLevel < 7 || form.glucoseLevel >= 140))
      ? 'red'
      : form.dangerSigns.length > 0 ||
        (!form.labsPending && form.hbLevel < 10.5) ||
        form.age < 19 ||
        form.age > 35 ||
        form.existingConditions !== 'None' ||
        form.previousComplications !== 'None'
      ? 'yellow'
      : 'green';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setErrorMsg('Mother full name is required.');
      setStep(1);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await addMotherOffline({
        name: form.name.trim(),
        age: Number(form.age),
        husbandName: form.husbandName,
        phone: form.phone,
        altPhone: form.altPhone,
        address: form.address,
        village: form.village || 'Ramapura',
        subCenter: form.subCenter,
        hamlet: form.hamlet,
        district: form.district,
        latitude: form.latitude,
        longitude: form.longitude,
        aadhaar: form.aadhaar,
        week: Number(form.week),
        gravida: Number(form.gravida),
        parity: Number(form.parity),
        lmp: form.lmp,
        edd: form.edd,
        existingConditions: form.existingConditions,
        bloodGroup: form.bloodGroup,
        hbLevel: Number(form.hbLevel),
        weight: Number(form.weight),
        glucoseLevel: Number(form.glucoseLevel),
        riskLevel: previewRisk,
        riskScore: previewRisk === 'red' ? 82 : previewRisk === 'yellow' ? 48 : 15,
        missedCheckins: 0,
        missedMedsCount: 0,
        ifaTabletsGiven: Number(form.ifaTabletsGiven),
        ttDoses: Number(form.ttDoses),
        ancVisitsCompleted: Number(form.ancVisitsCompleted),
        nextANC: form.nextANC,
        aiRiskExplanation: '',
        emergencyContact: form.emergencyContact,
        nearestHospital: form.nearestHospital,
        assignedDoctor: form.assignedDoctor,
        transportAvailable: form.transportAvailable,
        bp: form.bp,
        prescriptions: form.prescriptions
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        dangerSigns: form.dangerSigns,
        symptomNotes: form.symptomNotes,
        previousComplications: form.previousComplications,
        ifaAdherence: form.ifaAdherence,
        labsPending: form.labsPending,
      });

      setSavedMother({ id: created.id, name: form.name.trim() });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save mother record');
    } finally {
      setSubmitting(false);
    }
  };

  if (savedMother) {
    return (
      <div className="max-w-xl mx-auto bg-white border border-[#C8877A]/20 rounded-3xl p-8 text-center shadow-lg space-y-4">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h2 className="font-serif text-2xl font-bold text-[#2A1525]">
          {savedMother.name} Registered
        </h2>
        <p className="text-xs text-[#8A7A82]">
          Saved to MySQL database, live OpenStreetMap cluster view, and nearby maternity hospitals discovered for referral.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href={`/asha/appoint-doctor?motherId=${savedMother.id}`}
            className="px-5 py-2.5 rounded-full bg-[#C8877A] text-white text-xs font-semibold"
          >
            Appoint a Doctor
          </Link>
          <button
            onClick={() => router.push('/asha/dashboard')}
            className="px-5 py-2.5 rounded-full bg-[#2A1525] text-white text-xs font-semibold cursor-pointer"
          >
            Go to Dashboard
          </button>
          <Link
            href="/asha/mothers"
            className="px-5 py-2.5 rounded-full border border-[#C8877A]/30 text-[#2A1525] text-xs font-semibold"
          >
            View Mothers Registry
          </Link>
        </div>
      </div>
    );
  }

  const stepsMeta = [
    { num: 1, label: 'Identity & GPS Location', icon: User },
    { num: 2, label: 'Pregnancy & ANC', icon: Baby },
    { num: 3, label: 'Vitals, IFA & TT', icon: HeartPulse },
    { num: 4, label: 'Care Network & Save', icon: ShieldCheck },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Step Progress Header */}
      <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-4 flex justify-between gap-2">
        {stepsMeta.map((s) => (
          <button
            key={s.num}
            type="button"
            onClick={() => setStep(s.num)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl text-xs font-semibold transition-all cursor-pointer ${
              step === s.num
                ? 'bg-[#2A1525] text-white shadow'
                : step > s.num
                ? 'bg-emerald-50 text-emerald-700'
                : 'text-[#8A7A82]'
            }`}
          >
            <s.icon className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{s.label}</span>
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-2xl text-xs">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#C8877A]/15 rounded-3xl p-6 lg:p-8 shadow-[0_12px_40px_rgba(42,21,37,0.04)] space-y-6"
      >
        {step === 1 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <h3 className="font-serif text-xl font-bold text-[#2A1525]">
              Step 1: Mother Identity & Geolocation
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Full Name *</span>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Kavitha Devi"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Age (Years) *</span>
                <input
                  type="number"
                  required
                  min={15}
                  max={50}
                  value={form.age}
                  onChange={(e) => setForm({ ...form, age: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Husband / Guardian Name</span>
                <input
                  type="text"
                  value={form.husbandName}
                  onChange={(e) => setForm({ ...form, husbandName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Phone Number</span>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 9876543210"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
            </div>

            <div className="pt-2">
              <p className="text-xs font-semibold text-[#2A1525] mb-2">
                Household Location (OpenStreetMap & GPS Geocoding)
              </p>
              <LocationPicker
                address={form.address}
                village={form.village}
                district={form.district}
                latitude={form.latitude}
                longitude={form.longitude}
                onChange={(loc) =>
                  setForm((prev) => ({
                    ...prev,
                    address: loc.address,
                    village: loc.village,
                    district: loc.district,
                    latitude: loc.latitude,
                    longitude: loc.longitude,
                  }))
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Village / Ward *</span>
                <input
                  type="text"
                  value={form.village}
                  onChange={(e) => setForm({ ...form, village: e.target.value })}
                  placeholder="e.g. Ramapura"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Sub-Center / Hamlet</span>
                <input
                  type="text"
                  value={form.subCenter}
                  onChange={(e) => setForm({ ...form, subCenter: e.target.value })}
                  placeholder="e.g. Sub-Center 2"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">District</span>
                <input
                  type="text"
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
            </div>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <h3 className="font-serif text-xl font-bold text-[#2A1525]">
              Step 2: Pregnancy & ANC History (RMNCH+A)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">LMP Date</span>
                <input
                  type="date"
                  value={form.lmp}
                  onChange={(e) => handleLmpChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">EDD (Auto-calculated)</span>
                <input
                  type="date"
                  value={form.edd}
                  onChange={(e) => setForm({ ...form, edd: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Gestational Week</span>
                <input
                  type="number"
                  min={1}
                  max={42}
                  value={form.week}
                  onChange={(e) => setForm({ ...form, week: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Gravida</span>
                <input
                  type="number"
                  min={1}
                  value={form.gravida}
                  onChange={(e) => setForm({ ...form, gravida: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Parity</span>
                <input
                  type="number"
                  min={0}
                  value={form.parity}
                  onChange={(e) => setForm({ ...form, parity: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">ANC Visits Completed (of 4)</span>
                <input
                  type="number"
                  min={0}
                  max={8}
                  value={form.ancVisitsCompleted}
                  onChange={(e) => setForm({ ...form, ancVisitsCompleted: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">High-Risk / Existing Conditions</span>
                <select
                  value={form.existingConditions}
                  onChange={(e) => setForm({ ...form, existingConditions: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                >
                  <option value="None">None</option>
                  <option value="Hypertension / PIH">Hypertension / PIH</option>
                  <option value="Severe Anemia">Severe Anemia</option>
                  <option value="Gestational Diabetes (GDM)">Gestational Diabetes (GDM)</option>
                  <option value="Previous C-Section">Previous C-Section</option>
                  <option value="Multiple Pregnancy (Twins)">Multiple Pregnancy (Twins)</option>
                  <option value="Rh Negative">Rh Negative</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Next Scheduled ANC Date</span>
                <input
                  type="date"
                  value={form.nextANC}
                  onChange={(e) => setForm({ ...form, nextANC: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Previous Pregnancy Complications</span>
                <select
                  value={form.previousComplications}
                  onChange={(e) => setForm({ ...form, previousComplications: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                >
                  <option value="None">None</option>
                  <option value="Previous C-Section">Previous C-Section</option>
                  <option value="Previous Pre-eclampsia/High BP">Previous Pre-eclampsia / High BP</option>
                  <option value="Previous Miscarriage/Stillbirth">Previous Miscarriage / Stillbirth</option>
                  <option value="Previous Severe Anemia">Previous Severe Anemia</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">IFA / Supplement Adherence</span>
                <select
                  value={form.ifaAdherence}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      ifaAdherence: e.target.value as 'Taking regularly' | 'Irregular' | 'Not started',
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                >
                  <option value="Taking regularly">Taking regularly</option>
                  <option value="Irregular">Irregular</option>
                  <option value="Not started">Not started</option>
                </select>
              </label>
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-xl font-bold text-[#2A1525]">
                Step 3: Vitals, Field Symptoms &amp; IFA
              </h3>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2A1525] bg-[#FDF2F0] border border-[#C8877A]/30 px-3 py-1.5 rounded-full cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.labsPending}
                  onChange={(e) => setForm({ ...form, labsPending: e.target.checked })}
                  className="accent-[#C8877A]"
                />
                <span>Labs Not Tested Yet (Home Registration)</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Blood Pressure (mmHg)</span>
                <input
                  type="text"
                  value={form.bp}
                  onChange={(e) => setForm({ ...form, bp: e.target.value })}
                  placeholder="120/80"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">
                  Hemoglobin (g/dL) {form.labsPending ? '— Pending' : ''}
                </span>
                <input
                  type="number"
                  step="0.1"
                  disabled={form.labsPending}
                  value={form.labsPending ? '' : form.hbLevel}
                  placeholder={form.labsPending ? 'Not tested yet' : '11.2'}
                  onChange={(e) => setForm({ ...form, hbLevel: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8] disabled:opacity-50"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Weight (kg)</span>
                <input
                  type="number"
                  step="0.5"
                  value={form.weight}
                  onChange={(e) => setForm({ ...form, weight: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">
                  Blood Glucose (mg/dL) {form.labsPending ? '— Pending' : ''}
                </span>
                <input
                  type="number"
                  disabled={form.labsPending}
                  value={form.labsPending ? '' : form.glucoseLevel}
                  placeholder={form.labsPending ? 'Not tested yet' : '95'}
                  onChange={(e) => setForm({ ...form, glucoseLevel: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8] disabled:opacity-50"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Blood Group</span>
                <select
                  value={form.bloodGroup}
                  onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                >
                  {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">IFA Tablets Given (of 180)</span>
                <input
                  type="number"
                  min={0}
                  max={360}
                  value={form.ifaTabletsGiven}
                  onChange={(e) => setForm({ ...form, ifaTabletsGiven: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">TT Doses Completed</span>
                <select
                  value={form.ttDoses}
                  onChange={(e) => setForm({ ...form, ttDoses: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                >
                  <option value={0}>0 Doses</option>
                  <option value={1}>1 Dose (TT-1)</option>
                  <option value={2}>2 Doses (TT-2)</option>
                  <option value={3}>Booster</option>
                </select>
              </label>
            </div>

            {/* Quick-Select Maternal Danger Signs & Observation Notes (feeds RAG) */}
            <div className="bg-[#FEFAF8] border border-[#C8877A]/20 rounded-2xl p-4 space-y-4">
              <DangerSignSelector
                selected={form.dangerSigns}
                onChange={(next) => setForm({ ...form, dangerSigns: next })}
              />

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[#8A7A82]">
                  Symptom &amp; Observation Notes (Analyzed by Obstetric Textbook RAG for Doctor)
                </span>
                <textarea
                  rows={2}
                  value={form.symptomNotes}
                  onChange={(e) => setForm({ ...form, symptomNotes: e.target.value })}
                  placeholder="Describe any other symptoms, duration, or ASHA field observations..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-white text-[#2A1525] resize-none"
                />
              </label>
            </div>
          </motion.div>
        )}

        {step === 4 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <h3 className="font-serif text-xl font-bold text-[#2A1525]">
              Step 4: Referral Network & Confirm Registration
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Nearest Referral Hospital / PHC</span>
                <input
                  type="text"
                  value={form.nearestHospital}
                  onChange={(e) => setForm({ ...form, nearestHospital: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Emergency Contact</span>
                <input
                  type="text"
                  value={form.emergencyContact}
                  onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
                  placeholder="Husband / Family phone"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Assigned Doctor</span>
                <input
                  type="text"
                  value={form.assignedDoctor}
                  onChange={(e) => setForm({ ...form, assignedDoctor: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Supplements / Prescriptions</span>
                <input
                  type="text"
                  value={form.prescriptions}
                  onChange={(e) => setForm({ ...form, prescriptions: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
                />
              </label>
            </div>

            <div className="bg-[#FEFAF8] border border-[#C8877A]/20 rounded-2xl p-4 text-xs space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="font-bold text-[#2A1525]">Clinical Risk Preview:</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-bold uppercase ${
                    previewRisk === 'red'
                      ? 'bg-red-100 text-red-700'
                      : previewRisk === 'yellow'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {previewRisk === 'red'
                    ? 'High Risk'
                    : previewRisk === 'yellow'
                    ? 'Moderate Risk'
                    : 'Normal'}
                </span>
              </div>
              <p className="text-[#8A7A82]">
                {form.name || 'Mother'} • {form.village || 'Village N/A'} • Week {form.week} • BP {form.bp} • Hb {form.hbLevel} g/dL
              </p>
            </div>
          </motion.div>
        )}

        {/* Navigation Buttons */}
        <div className="flex justify-between items-center pt-4 border-t border-[#C8877A]/10">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="px-4 py-2.5 rounded-xl border border-[#C8877A]/20 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
          ) : (
            <Link
              href="/asha/mothers"
              className="px-4 py-2.5 rounded-xl border border-[#C8877A]/20 text-xs font-semibold"
            >
              Cancel
            </Link>
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="px-5 py-2.5 rounded-xl bg-[#2A1525] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              Next <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-[#C8877A] hover:bg-[#b57366] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{submitting ? 'Saving to Database...' : 'Save Mother to Database'}</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
