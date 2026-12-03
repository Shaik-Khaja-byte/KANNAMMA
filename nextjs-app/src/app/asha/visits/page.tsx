'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  Clock,
  MapPin,
  Plus,
  CheckCircle2,
  ClipboardCheck,
  X,
  Loader2
} from 'lucide-react';
import { useOffline } from '../components/OfflineContext';

interface HomeVisitRow {
  id: number;
  mother_id: number;
  mother_name: string;
  village: string;
  address: string;
  risk_level: string;
  week: number;
  visit_date: string;
  visit_time: string;
  visit_type: 'ANC' | 'PNC' | 'Routine' | 'Emergency';
  status: 'scheduled' | 'completed' | 'missed' | 'cancelled';
  bp_logged: string | null;
  weight_logged: number | null;
  hb_logged: number | null;
  ifa_given: number;
  tt_given: number;
  notes: string | null;
}

export default function HomeVisitsPage() {
  const { offlineMothers, refreshMothers } = useOffline();
  const [visits, setVisits] = useState<HomeVisitRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'scheduled' | 'completed'>('all');

  // Schedule Visit Modal
  const [showSchedule, setShowSchedule] = useState(false);
  const [schedForm, setSchedForm] = useState({
    mother_id: '',
    visit_date: new Date().toISOString().split('T')[0],
    visit_time: '10:30',
    visit_type: 'ANC',
    notes: '',
  });
  const [savingSched, setSavingSched] = useState(false);

  // Complete / Log Vitals Modal
  const [completingVisit, setCompletingVisit] = useState<HomeVisitRow | null>(null);
  const [vitalsForm, setVitalsForm] = useState({
    bp_logged: '120/80',
    weight_logged: 58,
    hb_logged: 11.2,
    ifa_given: 30,
    tt_given: false,
    notes: '',
  });
  const [savingVitals, setSavingVitals] = useState(false);

  const loadVisits = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/asha/visits', { cache: 'no-store' });
      if (res.ok) {
        setVisits(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVisits();
  }, [loadVisits]);

  useEffect(() => {
    if (!schedForm.mother_id && offlineMothers.length > 0) {
      setSchedForm((p) => ({ ...p, mother_id: offlineMothers[0].id }));
    }
  }, [offlineMothers, schedForm.mother_id]);

  const handleScheduleVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedForm.mother_id) return;
    setSavingSched(true);
    try {
      const res = await fetch('/api/asha/visits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(schedForm),
      });
      if (res.ok) {
        setShowSchedule(false);
        setSchedForm((p) => ({ ...p, notes: '' }));
        await loadVisits();
        await refreshMothers();
      }
    } finally {
      setSavingSched(false);
    }
  };

  const handleCompleteVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingVisit) return;
    setSavingVitals(true);
    try {
      const res = await fetch('/api/asha/visits', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: completingVisit.id,
          status: 'completed',
          ...vitalsForm,
        }),
      });
      if (res.ok) {
        setCompletingVisit(null);
        await loadVisits();
        await refreshMothers();
      }
    } finally {
      setSavingVitals(false);
    }
  };

  const filtered = visits.filter((v) => filter === 'all' || v.status === filter);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-5 flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex gap-2">
          {(['all', 'scheduled', 'completed'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-full text-xs font-semibold capitalize cursor-pointer ${
                filter === f
                  ? 'bg-[#2A1525] text-white'
                  : 'bg-[#F5E8E6]/60 text-[#2A1525] hover:bg-[#F5E8E6]'
              }`}
            >
              {f} ({f === 'all' ? visits.length : visits.filter((v) => v.status === f).length})
            </button>
          ))}
        </div>

        <button
          onClick={() => setShowSchedule(true)}
          disabled={offlineMothers.length === 0}
          className="px-4 py-2.5 rounded-full bg-[#C8877A] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#b57366] cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" /> Schedule Home Visit
        </button>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center items-center gap-2 text-xs text-[#8A7A82]">
          <Loader2 className="w-4 h-4 animate-spin text-[#C8877A]" /> Loading visits from MySQL...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-10 text-center text-xs text-[#8A7A82]">
          No home visits found in this category. Schedule a visit to track field ANC/PNC logs.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((visit) => (
            <motion.div
              key={visit.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white border border-[#C8877A]/15 rounded-3xl p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-[#2A1525]">{visit.mother_name}</h3>
                    <p className="text-xs text-[#8A7A82] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#C8877A]" />
                      {visit.village || 'Area N/A'} • Week {visit.week}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                      visit.status === 'completed'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {visit.visit_type} • {visit.status}
                  </span>
                </div>

                <div className="flex items-center gap-4 text-xs text-[#2A1525]/80 mt-3">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#C8877A]" /> {visit.visit_date}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#C8877A]" /> {visit.visit_time}
                  </span>
                </div>

                {visit.status === 'completed' && (
                  <div className="mt-3 bg-[#FEFAF8] border border-[#C8877A]/15 rounded-xl p-3 text-xs grid grid-cols-3 gap-2">
                    <div>
                      <span className="text-[10px] text-[#8A7A82] block">BP</span>
                      <span className="font-mono font-bold">{visit.bp_logged || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#8A7A82] block">Hb</span>
                      <span className="font-mono font-bold">{visit.hb_logged ?? '—'} g/dL</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#8A7A82] block">IFA Given</span>
                      <span className="font-mono font-bold">{visit.ifa_given} tabs</span>
                    </div>
                  </div>
                )}

                {visit.notes && <p className="text-xs text-[#8A7A82] mt-2">{visit.notes}</p>}
              </div>

              {visit.status !== 'completed' ? (
                <button
                  onClick={() => {
                    setCompletingVisit(visit);
                    setVitalsForm({
                      bp_logged: '120/80',
                      weight_logged: 58,
                      hb_logged: 11.0,
                      ifa_given: 30,
                      tt_given: false,
                      notes: visit.notes || '',
                    });
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#2A1525] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#3d2136] cursor-pointer"
                >
                  <ClipboardCheck className="w-4 h-4 text-[#D8A48F]" /> Log Vitals & Complete Visit
                </button>
              ) : (
                <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-semibold">
                  <CheckCircle2 className="w-4 h-4" /> Synced to Mother Profile
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* Schedule Visit Modal */}
      {showSchedule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1525]/50 backdrop-blur-sm p-4">
          <form onSubmit={handleScheduleVisit} className="bg-white rounded-3xl p-6 w-full max-w-md space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-serif text-lg font-bold text-[#2A1525]">Schedule Home Visit</h3>
              <button type="button" onClick={() => setShowSchedule(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-[#8A7A82]">Mother</span>
                <select
                  value={schedForm.mother_id}
                  onChange={(e) => setSchedForm({ ...schedForm, mother_id: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#C8877A]/20"
                >
                  {offlineMothers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.village})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Date</span>
                  <input
                    type="date"
                    required
                    value={schedForm.visit_date}
                    onChange={(e) => setSchedForm({ ...schedForm, visit_date: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#C8877A]/20"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[#8A7A82]">Time</span>
                  <input
                    type="time"
                    value={schedForm.visit_time}
                    onChange={(e) => setSchedForm({ ...schedForm, visit_time: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#C8877A]/20"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-[#8A7A82]">Visit Type</span>
                <select
                  value={schedForm.visit_type}
                  onChange={(e) => setSchedForm({ ...schedForm, visit_type: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#C8877A]/20"
                >
                  <option value="ANC">ANC Checkup</option>
                  <option value="PNC">PNC Post-Natal Visit</option>
                  <option value="Routine">Routine Home Visit</option>
                  <option value="Emergency">Emergency Follow-up</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[#8A7A82]">Notes</span>
                <input
                  type="text"
                  value={schedForm.notes}
                  onChange={(e) => setSchedForm({ ...schedForm, notes: e.target.value })}
                  placeholder="e.g. Check BP and deliver IFA tablets"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#C8877A]/20"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSchedule(false)}
                className="px-4 py-2 rounded-xl border border-[#C8877A]/20 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSched}
                className="px-5 py-2 rounded-xl bg-[#C8877A] text-white text-xs font-semibold cursor-pointer"
              >
                {savingSched ? 'Scheduling...' : 'Save Visit'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Complete Visit & Log Vitals Modal */}
      {completingVisit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1525]/50 backdrop-blur-sm p-4">
          <form onSubmit={handleCompleteVisit} className="bg-white rounded-3xl p-6 w-full max-w-md space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-serif text-lg font-bold text-[#2A1525]">
                Log Vitals — {completingVisit.mother_name}
              </h3>
              <button type="button" onClick={() => setCompletingVisit(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">BP (mmHg)</span>
                <input
                  type="text"
                  value={vitalsForm.bp_logged}
                  onChange={(e) => setVitalsForm({ ...vitalsForm, bp_logged: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Hemoglobin (g/dL)</span>
                <input
                  type="number"
                  step="0.1"
                  value={vitalsForm.hb_logged}
                  onChange={(e) =>
                    setVitalsForm({ ...vitalsForm, hb_logged: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">Weight (kg)</span>
                <input
                  type="number"
                  step="0.5"
                  value={vitalsForm.weight_logged}
                  onChange={(e) =>
                    setVitalsForm({ ...vitalsForm, weight_logged: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#8A7A82]">IFA Tablets Given</span>
                <input
                  type="number"
                  value={vitalsForm.ifa_given}
                  onChange={(e) =>
                    setVitalsForm({ ...vitalsForm, ifa_given: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-[#2A1525]">
              <input
                type="checkbox"
                checked={vitalsForm.tt_given}
                onChange={(e) => setVitalsForm({ ...vitalsForm, tt_given: e.target.checked })}
              />
              <span>TT Immunization Dose Administered</span>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[#8A7A82]">Field Notes</span>
              <textarea
                rows={2}
                value={vitalsForm.notes}
                onChange={(e) => setVitalsForm({ ...vitalsForm, notes: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#C8877A]/20"
              />
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCompletingVisit(null)}
                className="px-4 py-2 rounded-xl border border-[#C8877A]/20 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingVitals}
                className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                {savingVitals ? 'Saving...' : 'Complete & Sync'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
