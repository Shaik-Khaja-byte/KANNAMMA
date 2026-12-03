'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PhoneCall, AlertTriangle, CheckCircle2, Truck, Plus, X, Loader2 } from 'lucide-react';
import { useOffline } from '../components/OfflineContext';

interface EmergencyRow {
  id: number;
  mother_id: number;
  mother_name: string;
  village: string | null;
  phone: string | null;
  bp: string | null;
  hb_level: number | null;
  reason: string;
  source_phc: string | null;
  target_hospital: string | null;
  escort_asha: string | null;
  status: 'initiated' | 'dispatched' | 'en_route' | 'admitted' | 'resolved';
  severity: 'critical' | 'high' | 'moderate';
  eta_minutes: number | null;
  resolution_note: string | null;
  created_at: string;
  logs: { id: number; time: string; text: string }[];
}

export default function EmergencyCenterPage() {
  const { offlineMothers, refreshMothers } = useOffline();
  const [emergencies, setEmergencies] = useState<EmergencyRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [showTriggerModal, setShowTriggerModal] = useState(false);
  const [triggerForm, setTriggerForm] = useState({
    mother_id: '',
    reason: '',
    severity: 'critical',
    target_hospital: 'District Referral Hospital',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadEmergencies = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/asha/emergencies', { cache: 'no-store' });
      if (res.ok) setEmergencies(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEmergencies();
  }, [loadEmergencies]);

  useEffect(() => {
    if (!triggerForm.mother_id && offlineMothers.length > 0) {
      setTriggerForm((p) => ({ ...p, mother_id: offlineMothers[0].id }));
    }
  }, [offlineMothers, triggerForm.mother_id]);

  const handleTrigger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!triggerForm.mother_id || !triggerForm.reason.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/asha/emergencies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(triggerForm),
      });
      if (res.ok) {
        setShowTriggerModal(false);
        setTriggerForm((p) => ({ ...p, reason: '' }));
        await loadEmergencies();
        await refreshMothers();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const updateStatus = async (id: number, status: EmergencyRow['status'], note?: string) => {
    await fetch('/api/asha/emergencies', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status, resolution_note: note }),
    });
    await loadEmergencies();
  };

  return (
    <div className="space-y-6">
      <div className="bg-red-50/70 border border-red-200 rounded-3xl p-5 flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-red-600 text-white flex items-center justify-center">
            <PhoneCall className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-serif text-lg font-bold text-[#2A1525]">108 / PHC Emergency Referral Center</h3>
            <p className="text-xs text-[#8A7A82]">
              Database-backed emergency referrals & ambulance dispatch logs
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowTriggerModal(true)}
          disabled={offlineMothers.length === 0}
          className="px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" /> Trigger Emergency Referral
        </button>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center items-center gap-2 text-xs text-[#8A7A82]">
          <Loader2 className="w-4 h-4 animate-spin text-red-500" /> Loading emergency referrals...
        </div>
      ) : emergencies.length === 0 ? (
        <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-10 text-center text-xs text-[#8A7A82]">
          No active or past emergency referrals logged in the database.
        </div>
      ) : (
        <div className="space-y-4">
          {emergencies.map((em) => (
            <div
              key={em.id}
              className={`bg-white border rounded-3xl p-6 shadow-sm space-y-4 ${
                em.status === 'resolved' ? 'border-emerald-200 opacity-80' : 'border-red-300'
              }`}
            >
              <div className="flex flex-col sm:flex-row justify-between items-start gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <AlertTriangle
                      className={`w-4 h-4 ${em.status === 'resolved' ? 'text-emerald-600' : 'text-red-600'}`}
                    />
                    <h4 className="font-serif text-lg font-bold text-[#2A1525]">{em.mother_name}</h4>
                    <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-red-100 text-red-700">
                      {em.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#8A7A82] mt-1">
                    {em.village || 'Area N/A'} • Target: {em.target_hospital} • Reason: {em.reason}
                  </p>
                </div>

                {em.status !== 'resolved' && (
                  <div className="flex flex-wrap gap-2">
                    {em.status === 'initiated' && (
                      <button
                        onClick={() => updateStatus(em.id, 'dispatched')}
                        className="px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Truck className="w-3.5 h-3.5" /> Dispatch 108
                      </button>
                    )}
                    {em.status === 'dispatched' && (
                      <button
                        onClick={() => updateStatus(em.id, 'admitted')}
                        className="px-3 py-1.5 rounded-xl bg-[#2A1525] text-white text-xs font-semibold cursor-pointer"
                      >
                        Mark Admitted
                      </button>
                    )}
                    <button
                      onClick={() => updateStatus(em.id, 'resolved', 'Stabilized and resolved by ASHA/PHC')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                    </button>
                  </div>
                )}
              </div>

              {em.logs && em.logs.length > 0 && (
                <div className="bg-[#FEFAF8] rounded-2xl p-3 text-xs space-y-1 border border-[#C8877A]/10">
                  {em.logs.slice(0, 4).map((l) => (
                    <p key={l.id} className="text-[#8A7A82]">
                      <span className="font-mono text-[#2A1525] font-semibold">[{l.time}]</span> {l.text}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showTriggerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1525]/50 backdrop-blur-sm p-4">
          <form onSubmit={handleTrigger} className="bg-white rounded-3xl p-6 w-full max-w-md space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-serif text-lg font-bold text-[#2A1525]">Trigger Emergency Referral</h3>
              <button type="button" onClick={() => setShowTriggerModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-[#8A7A82]">Mother</span>
                <select
                  value={triggerForm.mother_id}
                  onChange={(e) => setTriggerForm({ ...triggerForm, mother_id: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#C8877A]/20"
                >
                  {offlineMothers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.village})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[#8A7A82]">Emergency Reason *</span>
                <input
                  type="text"
                  required
                  value={triggerForm.reason}
                  onChange={(e) => setTriggerForm({ ...triggerForm, reason: e.target.value })}
                  placeholder="e.g. Severe pre-eclampsia BP 160/110, vaginal bleeding"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#C8877A]/20"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[#8A7A82]">Target Referral Hospital</span>
                <input
                  type="text"
                  value={triggerForm.target_hospital}
                  onChange={(e) => setTriggerForm({ ...triggerForm, target_hospital: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#C8877A]/20"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTriggerModal(false)}
                className="px-4 py-2 rounded-xl border border-[#C8877A]/20 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
              >
                {submitting ? 'Triggering...' : 'Dispatch Alert'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
