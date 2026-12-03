'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Stethoscope, Lock, AlertCircle, ArrowRight, ArrowLeft, Building2, Loader2 } from 'lucide-react';

interface DoctorDirectoryItem {
  id: number;
  name: string;
  specialization: string;
  hospital_name: string;
  gender: string;
}

export default function DoctorLoginPage() {
  const [directory, setDirectory] = useState<DoctorDirectoryItem[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [doctorName, setDoctorName] = useState('');
  const [password, setPassword] = useState('doctor@2026');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/doctor/auth/doctors-list', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { doctors: [] }))
      .then((d) => {
        const list: DoctorDirectoryItem[] = d.doctors || [];
        setDirectory(list);
        if (list.length > 0) {
          setDoctorName(list[0].name);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingDocs(false));
  }, []);

  const selectedDoc = directory.find((d) => d.name === doctorName);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctorName.trim() || !password) {
      setError('Please select a registered doctor and enter the password.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/doctor/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: doctorName.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        setLoading(false);
        return;
      }

      window.location.href = '/doctor/dashboard';
    } catch {
      setError('Network error connecting to doctor authentication service.');
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 py-12"
      style={{
        background:
          'linear-gradient(155deg, #FFF8F6 0%, #FEF0ED 25%, #F8E8F0 55%, #EDE0F2 100%)',
      }}
    >
      <div className="w-full max-w-md bg-white/95 backdrop-blur-md border border-[#C8877A]/20 rounded-3xl p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/login"
            className="text-xs font-semibold text-[#8A7A82] hover:text-[#2A1525] flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Role Portal
          </Link>
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#C8877A]">
            Clinical Doctor OS
          </span>
        </div>

        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-[#2A1525] text-[#D8A48F] flex items-center justify-center mx-auto shadow-md">
            <Stethoscope className="w-7 h-7" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-[#2A1525]">Doctor Sign In</h1>
          <p className="text-xs text-[#8A7A82]">
            Select your registered doctor profile to access mothers referred to you.
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-3.5 py-2.5 rounded-2xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5 text-xs">
            <span className="font-semibold text-[#2A1525]">Select Registered Doctor</span>
            {loadingDocs ? (
              <div className="flex items-center gap-2 py-3 px-3 rounded-xl border border-[#C8877A]/25 bg-[#FEFAF8] text-[#8A7A82]">
                <Loader2 className="w-4 h-4 animate-spin text-[#C8877A]" /> Loading doctors from database...
              </div>
            ) : (
              <select
                required
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                className="w-full px-3.5 py-3 rounded-xl border border-[#C8877A]/25 bg-[#FEFAF8] text-xs font-medium text-[#2A1525] focus:outline-none focus:border-[#C8877A]"
              >
                <option value="" disabled>
                  -- Select Doctor Profile --
                </option>
                {directory.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name} — {d.hospital_name}
                  </option>
                ))}
              </select>
            )}
          </label>

          {selectedDoc && (
            <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-xl p-3 text-[11px] space-y-0.5">
              <div className="font-bold text-[#2A1525]">{selectedDoc.name}</div>
              <div className="text-[#8A7A82]">{selectedDoc.specialization}</div>
              <div className="text-[#C8877A] font-semibold">{selectedDoc.hospital_name}</div>
            </div>
          )}

          <label className="block space-y-1.5 text-xs">
            <span className="font-semibold text-[#2A1525]">Password</span>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8A7A82] absolute left-3.5 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="doctor@2026"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#C8877A]/25 bg-[#FEFAF8] text-sm focus:outline-none focus:border-[#C8877A]"
              />
            </div>
          </label>

          <button
            type="submit"
            disabled={loading || loadingDocs || !doctorName}
            className="w-full py-3 rounded-xl bg-[#2A1525] hover:bg-[#3d2036] text-white text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
          >
            <span>{loading ? 'Signing In...' : 'Access Doctor Dashboard'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-3 text-[11px] text-[#8A7A82] flex items-start gap-2">
          <Building2 className="w-4 h-4 text-[#C8877A] shrink-0 mt-0.5" />
          <div>
            Standard testing password for all doctor accounts:{' '}
            <code className="font-mono font-bold text-[#2A1525]">doctor@2026</code>
          </div>
        </div>
      </div>
    </div>
  );
}
