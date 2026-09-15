'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  Clock,
  Plus,
  CheckCircle,
  Heart,
  Scale,
  X,
  ClipboardList
} from 'lucide-react';
import AshaShell from '../components/AshaShell';
import { useLanguage } from '../components/LanguageContext';
import { useOffline } from '../components/OfflineContext';

interface ScheduledVisit {
  id: string;
  motherId: string;
  motherName: string;
  village: string;
  date: string;
  time: string;
  status: 'pending' | 'completed';
  notes?: string;
  bpLogged?: string;
  weightLogged?: number;
  hbLogged?: number;
  medsCompliant?: boolean;
}

export default function AshaVisits() {
  const { t } = useLanguage();
  const { offlineMothers } = useOffline();

  // Primary list of scheduled visits
  const [visits, setVisits] = useState<ScheduledVisit[]>([
    { id: 'v1', motherId: 'm2', motherName: 'Sujata Gowda', village: 'Ramapura', date: '2026-05-20', time: '10:30 AM', status: 'pending', notes: 'Pre-eclampsia home screening.' },
    { id: 'v2', motherId: 'm1', motherName: 'Priya Sharma', village: 'Hosur', date: '2026-05-21', time: '02:00 PM', status: 'pending', notes: 'Urine protein collection strip check.' },
    { id: 'v3', motherId: 'm3', motherName: 'Amanya Reddy', village: 'Kanakapura', date: '2026-05-18', time: '09:00 AM', status: 'completed', notes: 'Routine supplement check. Everything stable.', bpLogged: '112/72', weightLogged: 53, hbLogged: 12.1, medsCompliant: true },
  ]);

  // Modals state
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [logVitalsOpen, setLogVitalsOpen] = useState<ScheduledVisit | null>(null);

  // New visit scheduling form state
  const [newVisit, setNewVisit] = useState({
    motherId: '',
    date: '',
    time: '10:00 AM',
    notes: '',
  });

  // Vitals logging form state
  const [vitalsForm, setVitalsForm] = useState({
    bp: '',
    weight: '',
    hb: '',
    medsCompliant: true,
    notes: '',
  });

  const handleScheduleVisit = (e: React.FormEvent) => {
    e.preventDefault();
    const selectedMother = offlineMothers.find((m) => m.id === newVisit.motherId) || offlineMothers[0];
    const newVisitObj: ScheduledVisit = {
      id: `v-new-${Date.now()}`,
      motherId: newVisit.motherId,
      motherName: selectedMother.name,
      village: selectedMother.village,
      date: newVisit.date || new Date().toISOString().split('T')[0],
      time: newVisit.time,
      status: 'pending',
      notes: newVisit.notes,
    };
    setVisits((prev) => [newVisitObj, ...prev]);
    setScheduleOpen(false);
    setNewVisit({ motherId: '', date: '', time: '10:00 AM', notes: '' });
  };

  const handleLogVitalsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logVitalsOpen) return;

    setVisits((prev) =>
      prev.map((visit) =>
        visit.id === logVitalsOpen.id
          ? {
              ...visit,
              status: 'completed',
              bpLogged: vitalsForm.bp || '120/80',
              weightLogged: parseFloat(vitalsForm.weight) || 60,
              hbLogged: parseFloat(vitalsForm.hb) || 11.5,
              medsCompliant: vitalsForm.medsCompliant,
              notes: vitalsForm.notes || visit.notes,
            }
          : visit
      )
    );

    setLogVitalsOpen(null);
    setVitalsForm({ bp: '', weight: '', hb: '', medsCompliant: true, notes: '' });
  };

  return (
    <AshaShell>
      <div className="space-y-6 max-w-4xl mx-auto pb-12 relative">
        
        {/* ── HEADER PANEL WITH QUICK ACTION ── */}
        <div className="flex justify-between items-center">
          <div>
            <h3 className="font-serif text-lg font-bold text-[#2A1525]">{t('visits')}</h3>
            <p className="text-xs text-[#8A7A82]">Manage home health screenings and document medical compliances</p>
          </div>
          <button
            onClick={() => setScheduleOpen(true)}
            className="bg-[#C8877A] hover:bg-[#C8877A]/95 text-white shadow-md px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Schedule Visit</span>
          </button>
        </div>

        {/* ── VISITS TIMELINE GRID ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Pending Visits Panel */}
          <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-5 shadow-sm space-y-4">
            <h4 className="font-serif text-base font-bold text-[#2A1525] flex items-center gap-2 border-b border-[#C8877A]/10 pb-2">
              <Clock className="w-4.5 h-4.5 text-amber-500" /> Pending Screening Visits
            </h4>
            
            <div className="space-y-3">
              {visits.filter((v) => v.status === 'pending').map((visit) => (
                <div
                  key={visit.id}
                  className="bg-[#FEFAF8] border border-[#C8877A]/10 rounded-2xl p-4 space-y-3 hover:border-[#C8877A]/25 transition-all"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-[#C8877A]/15 flex items-center justify-center font-serif text-xs font-bold text-[#C8877A]">
                        {visit.motherName.charAt(0)}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#2A1525]">{visit.motherName}</p>
                        <p className="text-[10px] text-[#8A7A82]">{visit.village} Village</p>
                      </div>
                    </div>
                    <span className="text-[10px] text-[#C8877A] font-semibold font-mono">
                      {visit.date} · {visit.time}
                    </span>
                  </div>
                  
                  {visit.notes && (
                    <p className="text-[11px] text-[#8A7A82] bg-white border border-[#C8877A]/5 p-2 rounded-lg italic">
                      &quot;{visit.notes}&quot;
                    </p>
                  )}

                  <div className="flex justify-end gap-2 pt-2 border-t border-[#C8877A]/5">
                    <button
                      onClick={() => {
                        setLogVitalsOpen(visit);
                        setVitalsForm({
                          bp: '',
                          weight: '',
                          hb: '',
                          medsCompliant: true,
                          notes: visit.notes || '',
                        });
                      }}
                      className="bg-[#2A1525] hover:bg-[#C8877A] text-white text-[10px] font-semibold px-3 py-1.5 rounded-lg transition-all"
                    >
                      Log Vitals & Complete
                    </button>
                  </div>
                </div>
              ))}

              {visits.filter((v) => v.status === 'pending').length === 0 && (
                <p className="text-center text-xs text-[#8A7A82] py-6">No pending scheduled visits.</p>
              )}
            </div>
          </div>

          {/* Completed Visit Logs */}
          <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-5 shadow-sm space-y-4">
            <h4 className="font-serif text-base font-bold text-[#2A1525] flex items-center gap-2 border-b border-[#C8877A]/10 pb-2">
              <CheckCircle className="w-4.5 h-4.5 text-[#4CAF9A]" /> Completed Visit Reports
            </h4>

            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
              {visits.filter((v) => v.status === 'completed').map((visit) => (
                <div
                  key={visit.id}
                  className="bg-emerald-50/10 border border-emerald-100/50 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center font-serif text-xs font-bold text-emerald-600">
                        {visit.motherName.charAt(0)}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#2A1525]">{visit.motherName}</p>
                        <p className="text-[10px] text-[#8A7A82]">Completed Screenings · {visit.village}</p>
                      </div>
                    </div>
                    <span className="text-[9px] bg-emerald-50 text-emerald-600 font-bold border border-emerald-100 px-2 py-0.5 rounded-full">
                      Logged Verified
                    </span>
                  </div>

                  {/* Vitals Summary Pill Row */}
                  <div className="grid grid-cols-4 gap-2 text-center text-[10px] bg-white p-2 rounded-xl border border-emerald-100/40">
                    <div>
                      <p className="text-[#8A7A82] text-[8px] uppercase tracking-wider">BP</p>
                      <p className="font-semibold text-[#2A1525] font-mono">{visit.bpLogged}</p>
                    </div>
                    <div>
                      <p className="text-[#8A7A82] text-[8px] uppercase tracking-wider">Weight</p>
                      <p className="font-semibold text-[#2A1525] font-mono">{visit.weightLogged} kg</p>
                    </div>
                    <div>
                      <p className="text-[#8A7A82] text-[8px] uppercase tracking-wider">Hb</p>
                      <p className="font-semibold text-[#2A1525] font-mono">{visit.hbLogged} g/d</p>
                    </div>
                    <div>
                      <p className="text-[#8A7A82] text-[8px] uppercase tracking-wider">Meds</p>
                      <p className={`font-semibold text-[9px] ${visit.medsCompliant ? 'text-[#4CAF9A]' : 'text-red-500'}`}>
                        {visit.medsCompliant ? 'Yes' : 'No'}
                      </p>
                    </div>
                  </div>

                  {visit.notes && (
                    <p className="text-[10px] text-[#8A7A82] bg-white p-2 rounded-lg border border-[#C8877A]/5 italic leading-snug">
                      &quot;{visit.notes}&quot;
                    </p>
                  )}
                </div>
              ))}

              {visits.filter((v) => v.status === 'completed').length === 0 && (
                <p className="text-center text-xs text-[#8A7A82] py-6">No completed visits recorded.</p>
              )}
            </div>
          </div>
        </div>

        {/* ── VISITS CALENDAR TIMELINE VIEW ── */}
        <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-5 shadow-sm">
          <h4 className="font-serif text-base font-bold text-[#2A1525] mb-4">Calendar Schedule Tracker</h4>
          <div className="grid grid-cols-7 gap-2 text-center text-xs border-b border-[#C8877A]/10 pb-2 mb-2 font-semibold text-[#8A7A82]">
            <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
          </div>
          <div className="grid grid-cols-7 gap-2 text-center h-20 text-xs">
            {Array.from({ length: 14 }).map((_, i) => {
              const dayNum = 17 + i;
              const isToday = dayNum === 20;
              const hasVisit = dayNum === 20 || dayNum === 21 || dayNum === 18;
              return (
                <div
                  key={i}
                  className={`p-2 rounded-xl flex flex-col justify-between border transition-all ${
                    isToday
                      ? 'bg-[#C8877A]/10 border-[#C8877A] font-bold text-[#C8877A]'
                      : 'bg-[#FEFAF8] border-[#C8877A]/5 text-[#2A1525]/75'
                  }`}
                >
                  <span>{dayNum}</span>
                  {hasVisit && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C8877A] mx-auto mb-1 animate-pulse" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ── SCHEDULE NEW VISIT DIALOG (MODAL) ── */}
        <AnimatePresence>
          {scheduleOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.3 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black z-40"
                onClick={() => setScheduleOpen(false)}
              />

              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                className="fixed inset-x-4 top-1/4 md:left-1/3 md:right-1/3 bg-white border border-[#C8877A]/25 rounded-3xl p-6 shadow-2xl z-50 space-y-4"
              >
                <div className="flex justify-between items-center border-b border-[#C8877A]/10 pb-3">
                  <h4 className="font-serif text-base font-bold text-[#2A1525] flex items-center gap-1.5">
                    <Calendar className="w-5 h-5 text-[#C8877A]" /> Schedule Home Visit
                  </h4>
                  <button onClick={() => setScheduleOpen(false)} className="p-1 hover:bg-[#F5E8E6] rounded-full text-[#8A7A82]">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleScheduleVisit} className="space-y-4 text-xs">
                  <div className="space-y-1">
                    <label className="font-bold text-[#2A1525] block">Select Mother</label>
                    <select
                      value={newVisit.motherId}
                      onChange={(e) => setNewVisit((prev) => ({ ...prev, motherId: e.target.value }))}
                      required
                      className="w-full border border-[#C8877A]/20 rounded-xl px-3 py-2 bg-white"
                    >
                      <option value="">Select pregnant mother...</option>
                      {offlineMothers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.village})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-[#2A1525] block">Date</label>
                      <input
                        type="date"
                        required
                        value={newVisit.date}
                        onChange={(e) => setNewVisit((prev) => ({ ...prev, date: e.target.value }))}
                        className="w-full border border-[#C8877A]/20 rounded-xl px-3 py-2"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-[#2A1525] block">Time Slot</label>
                      <input
                        type="text"
                        required
                        value={newVisit.time}
                        onChange={(e) => setNewVisit((prev) => ({ ...prev, time: e.target.value }))}
                        className="w-full border border-[#C8877A]/20 rounded-xl px-3 py-2"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#2A1525] block">Screening Intent / Visit Notes</label>
                    <textarea
                      value={newVisit.notes}
                      onChange={(e) => setNewVisit((prev) => ({ ...prev, notes: e.target.value }))}
                      placeholder="e.g. Check blood sugar levels"
                      className="w-full border border-[#C8877A]/20 rounded-xl px-3 py-2 h-14"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-[#2A1525] hover:bg-[#C8877A] text-white py-2.5 rounded-xl font-semibold transition-all mt-2"
                  >
                    Confirm Visit Schedule
                  </button>
                </form>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* ── MANUAL VITALS ENTRY DIALOG (MODAL) ── */}
        <AnimatePresence>
          {logVitalsOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.3 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black z-40"
                onClick={() => setLogVitalsOpen(null)}
              />

              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                className="fixed inset-x-4 top-1/4 md:left-1/3 md:right-1/3 bg-white border border-[#C8877A]/25 rounded-3xl p-6 shadow-2xl z-50 space-y-4"
              >
                <div className="flex justify-between items-center border-b border-[#C8877A]/10 pb-3">
                  <div>
                    <h4 className="font-serif text-base font-bold text-[#2A1525] flex items-center gap-1.5">
                      <ClipboardList className="w-5 h-5 text-[#4CAF9A]" /> Log Screening Vitals
                    </h4>
                    <p className="text-[10px] text-[#8A7A82] mt-0.5">Mother: {logVitalsOpen.motherName}</p>
                  </div>
                  <button onClick={() => setLogVitalsOpen(null)} className="p-1 hover:bg-[#F5E8E6] rounded-full text-[#8A7A82]">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleLogVitalsSubmit} className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-[#2A1525] block flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5 text-red-500" /> BP (mmHg)
                      </label>
                      <input
                        type="text"
                        required
                        value={vitalsForm.bp}
                        onChange={(e) => setVitalsForm((prev) => ({ ...prev, bp: e.target.value }))}
                        placeholder="e.g. 120/80"
                        className="w-full border border-[#C8877A]/20 rounded-xl px-3 py-2"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-[#2A1525] block flex items-center gap-1">
                        <Scale className="w-3.5 h-3.5 text-indigo-500" /> Weight (Kg)
                      </label>
                      <input
                        type="number"
                        required
                        value={vitalsForm.weight}
                        onChange={(e) => setVitalsForm((prev) => ({ ...prev, weight: e.target.value }))}
                        placeholder="e.g. 62"
                        className="w-full border border-[#C8877A]/20 rounded-xl px-3 py-2"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-[#2A1525] block">Hemoglobin (Hb g/dL)</label>
                      <input
                        type="text"
                        required
                        value={vitalsForm.hb}
                        onChange={(e) => setVitalsForm((prev) => ({ ...prev, hb: e.target.value }))}
                        placeholder="e.g. 10.8"
                        className="w-full border border-[#C8877A]/20 rounded-xl px-3 py-2"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-[#2A1525] block">Medication Compliance</label>
                      <select
                        value={vitalsForm.medsCompliant ? 'yes' : 'no'}
                        onChange={(e) => setVitalsForm((prev) => ({ ...prev, medsCompliant: e.target.value === 'yes' }))}
                        className="w-full border border-[#C8877A]/20 rounded-xl px-3 py-2 bg-white"
                      >
                        <option value="yes">Compliant (Taken)</option>
                        <option value="no">Non-Compliant (Missed)</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#2A1525] block">Screening Observation Notes</label>
                    <textarea
                      value={vitalsForm.notes}
                      onChange={(e) => setVitalsForm((prev) => ({ ...prev, notes: e.target.value }))}
                      placeholder="Enter details of visit..."
                      className="w-full border border-[#C8877A]/20 rounded-xl px-3 py-2 h-14"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-[#4CAF9A] hover:bg-[#4CAF9A]/95 text-white py-2.5 rounded-xl font-semibold transition-all mt-2"
                  >
                    Save Report & Complete Visit
                  </button>
                </form>
              </motion.div>
            </>
          )}
        </AnimatePresence>

      </div>
    </AshaShell>
  );
}
