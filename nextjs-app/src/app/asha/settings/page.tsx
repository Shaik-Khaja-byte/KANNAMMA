'use client';

import React, { useState, useEffect } from 'react';
import { UserCheck, Sliders, Save, CheckCircle2, Loader2 } from 'lucide-react';
import { useOffline } from '../components/OfflineContext';

export default function SystemSettingsPage() {
  const { ashaProfile, refreshProfile } = useOffline();

  const [profileForm, setProfileForm] = useState({
    region: '',
    sector: '',
    assignedVillage: '',
    phone: '',
  });

  const [thresholds, setThresholds] = useState({
    bp_systolic_threshold: 140,
    bp_diastolic_threshold: 90,
    hb_threshold: 10.0,
    glucose_threshold: 140,
    sms_reminders_enabled: true,
    ivr_reminders_enabled: true,
    preferred_language: 'en',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (ashaProfile) {
      setProfileForm({
        region: ashaProfile.region || '',
        sector: ashaProfile.sector || '',
        assignedVillage: ashaProfile.assignedVillage || '',
        phone: ashaProfile.phone || '',
      });
    }
  }, [ashaProfile]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/asha/settings', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          setThresholds({
            bp_systolic_threshold: Number(data.bp_systolic_threshold ?? 140),
            bp_diastolic_threshold: Number(data.bp_diastolic_threshold ?? 90),
            hb_threshold: Number(data.hb_threshold ?? 10.0),
            glucose_threshold: Number(data.glucose_threshold ?? 140),
            sms_reminders_enabled: Boolean(data.sms_reminders_enabled),
            ivr_reminders_enabled: Boolean(data.ivr_reminders_enabled),
            preferred_language: String(data.preferred_language || 'en'),
          });
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await Promise.all([
        fetch('/api/asha/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(profileForm),
        }),
        fetch('/api/asha/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(thresholds),
        }),
      ]);
      await refreshProfile();
      setSavedMsg('Settings and ASHA profile saved to MySQL.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex justify-center items-center gap-2 text-xs text-[#8A7A82]">
        <Loader2 className="w-4 h-4 animate-spin text-[#C8877A]" /> Loading settings...
      </div>
    );
  }

  return (
    <form onSubmit={handleSaveAll} className="max-w-3xl space-y-6">
      {savedMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-2xl text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Worker Profile */}
      <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-6 space-y-4">
        <h3 className="font-serif text-lg font-bold text-[#2A1525] flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-[#C8877A]" /> Authenticated ASHA Worker Profile
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3 rounded-xl bg-[#FEFAF8] border border-[#C8877A]/10">
            <span className="text-[#8A7A82] block">Worker Name & ID</span>
            <span className="font-bold text-[#2A1525]">
              {ashaProfile?.name || '—'} ({ashaProfile?.workerId || '—'})
            </span>
          </div>
          <div className="p-3 rounded-xl bg-[#FEFAF8] border border-[#C8877A]/10">
            <span className="text-[#8A7A82] block">Username & Role</span>
            <span className="font-bold text-[#2A1525]">
              {ashaProfile?.username || '—'} • {ashaProfile?.role?.toUpperCase() || 'ASHA'}
            </span>
          </div>
          <label className="space-y-1">
            <span className="font-semibold text-[#8A7A82]">Assigned Region</span>
            <input
              type="text"
              value={profileForm.region}
              onChange={(e) => setProfileForm({ ...profileForm, region: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#8A7A82]">PHC / Sector</span>
            <input
              type="text"
              value={profileForm.sector}
              onChange={(e) => setProfileForm({ ...profileForm, sector: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#8A7A82]">Primary Village</span>
            <input
              type="text"
              value={profileForm.assignedVillage}
              onChange={(e) => setProfileForm({ ...profileForm, assignedVillage: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#8A7A82]">Phone</span>
            <input
              type="text"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
            />
          </label>
        </div>
      </div>

      {/* Clinical Thresholds */}
      <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-6 space-y-4">
        <h3 className="font-serif text-lg font-bold text-[#2A1525] flex items-center gap-2">
          <Sliders className="w-5 h-5 text-[#C8877A]" /> Clinical Alert Thresholds
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-[#8A7A82]">BP Systolic Alert (&ge; mmHg)</span>
            <input
              type="number"
              value={thresholds.bp_systolic_threshold}
              onChange={(e) =>
                setThresholds({ ...thresholds, bp_systolic_threshold: Number(e.target.value) })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#8A7A82]">BP Diastolic Alert (&ge; mmHg)</span>
            <input
              type="number"
              value={thresholds.bp_diastolic_threshold}
              onChange={(e) =>
                setThresholds({ ...thresholds, bp_diastolic_threshold: Number(e.target.value) })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#8A7A82]">Anemia Hb Alert (&lt; g/dL)</span>
            <input
              type="number"
              step="0.1"
              value={thresholds.hb_threshold}
              onChange={(e) =>
                setThresholds({ ...thresholds, hb_threshold: Number(e.target.value) })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#8A7A82]">Blood Glucose Alert (&ge; mg/dL)</span>
            <input
              type="number"
              value={thresholds.glucose_threshold}
              onChange={(e) =>
                setThresholds({ ...thresholds, glucose_threshold: Number(e.target.value) })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8]"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-6 pt-2 text-xs font-semibold text-[#2A1525]">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={thresholds.sms_reminders_enabled}
              onChange={(e) =>
                setThresholds({ ...thresholds, sms_reminders_enabled: e.target.checked })
              }
            />
            <span>Enable SMS ANC Reminders</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={thresholds.ivr_reminders_enabled}
              onChange={(e) =>
                setThresholds({ ...thresholds, ivr_reminders_enabled: e.target.checked })
              }
            />
            <span>Enable Regional IVR Voice Calls</span>
          </label>
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="px-6 py-3 rounded-full bg-[#C8877A] hover:bg-[#b57366] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
      >
        <Save className="w-4 h-4" />
        <span>{saving ? 'Saving...' : 'Save Settings to Database'}</span>
      </button>
    </form>
  );
}
