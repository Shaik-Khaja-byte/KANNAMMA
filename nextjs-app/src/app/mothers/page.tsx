'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Heart,
  Search,
  MapPin,
  Calendar,
  Stethoscope,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Loader2,
  UserCheck,
  ShieldAlert,
} from 'lucide-react';
import {
  useLiveTranslation,
  LanguageSwitcher,
} from '@/components/LiveTranslationContext';

interface MotherRow {
  id: number;
  name: string;
  age: number;
  week: number;
  village: string | null;
  district: string | null;
  address: string | null;
  phone: string | null;
  risk_level: 'green' | 'yellow' | 'red';
  anc_visits_completed: number | null;
  next_anc: string | null;
  assigned_asha_name: string | null;
  assigned_doctor: string | null;
  nearest_hospital: string | null;
  edd: string | null;
  blood_group: string | null;
}

function getTrimester(week: number): 1 | 2 | 3 {
  if (week <= 13) return 1;
  if (week <= 27) return 2;
  return 3;
}

export default function MothersDirectoryPage() {
  const { tr } = useLiveTranslation();
  const [mothers, setMothers] = useState<MotherRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<'all' | 'green' | 'yellow' | 'red'>('all');
  const [trimesterFilter, setTrimesterFilter] = useState<'all' | '1' | '2' | '3'>('all');
  const [villageFilter, setVillageFilter] = useState('all');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('/api/mothers', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load mothers directory');
        return res.json();
      })
      .then((rows) => {
        if (active && Array.isArray(rows)) {
          setMothers(rows);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load directory');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const villages = useMemo(() => {
    const set = new Set<string>();
    for (const m of mothers) {
      const label = (m.village || m.district || '').trim();
      if (label) set.add(label);
    }
    return Array.from(set).sort();
  }, [mothers]);

  const filteredMothers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mothers.filter((m) => {
      const area = (m.village || m.district || '').trim();
      const matchesSearch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        area.toLowerCase().includes(q) ||
        (m.address || '').toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q) ||
        String(m.week).includes(q);
      const matchesRisk = riskFilter === 'all' || m.risk_level === riskFilter;
      const matchesTri =
        trimesterFilter === 'all' || String(getTrimester(Number(m.week || 1))) === trimesterFilter;
      const matchesVillage = villageFilter === 'all' || area === villageFilter;
      return matchesSearch && matchesRisk && matchesTri && matchesVillage;
    });
  }, [mothers, search, riskFilter, trimesterFilter, villageFilter]);

  return (
    <div
      className="min-h-screen relative overflow-hidden"
      style={{
        background:
          'linear-gradient(155deg, #FFF9F7 0%, #FDF2EE 28%, #FAF0F5 65%, #F4E9F6 100%)',
      }}
    >
      {/* Subtle decorative glow */}
      <div
        className="pointer-events-none fixed -top-40 -right-40 w-[620px] h-[620px] rounded-full opacity-40"
        style={{
          background: 'radial-gradient(circle, rgba(200,135,122,0.28) 0%, transparent 65%)',
          filter: 'blur(90px)',
        }}
      />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#8A7A82] hover:text-[#2A1525] bg-white/80 backdrop-blur px-3.5 py-2 rounded-full border border-[#C8877A]/20 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{tr('Back to Role Selection')}</span>
          </Link>

          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            <Link href="/" className="font-serif text-xl font-medium tracking-wide text-[#2A1525]">
              Kann<span className="text-[#C8877A]">amma</span>{' '}
              <span className="text-[10px] font-sans uppercase tracking-[0.2em] text-[#8A7A82] ml-1 hidden sm:inline">
                {tr("Mother's Companion")}
              </span>
            </Link>
          </div>
        </div>

        {/* Hero banner */}
        <div className="bg-gradient-to-br from-[#2A1525] via-[#3A1D33] to-[#2A1525] text-[#FEFAF8] rounded-3xl p-6 sm:p-8 shadow-xl border border-white/10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-[#C8877A]/20 text-[#E8B4AC] border border-[#C8877A]/30">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{tr('Personal Maternal Care Space')}</span>
              </div>
              <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight">
                {tr('Select Your Profile to Enter Your Care Space')}
              </h1>
              <p className="text-xs sm:text-sm text-[#E8B4AC]/85 leading-relaxed">
                {tr(
                  'Every registered mother in Kannamma has her own warm space for daily habit streaks, pregnancy milestones, trusted doctor guides, private journaling, and gentle support.'
                )}
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur border border-white/15 rounded-2xl px-5 py-4 text-center shrink-0">
              <p className="text-[10px] uppercase tracking-widest text-[#E8B4AC] font-mono">
                {tr('Registered Mothers')}
              </p>
              <p className="font-serif text-3xl font-bold text-white mt-0.5">{mothers.length}</p>
            </div>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="bg-white/90 backdrop-blur rounded-2xl border border-[#C8877A]/15 p-4 shadow-sm space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-[#8A7A82] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr('Search by your name, village, address, or week...')}
                className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#FEFAF8] border border-[#C8877A]/20 rounded-xl text-[#2A1525] placeholder-[#8A7A82] focus:outline-none focus:border-[#C8877A]"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={trimesterFilter}
                onChange={(e) => setTrimesterFilter(e.target.value as 'all' | '1' | '2' | '3')}
                className="w-full px-3 py-2.5 text-xs bg-[#FEFAF8] border border-[#C8877A]/20 rounded-xl text-[#2A1525] focus:outline-none focus:border-[#C8877A]"
              >
                <option value="all">{tr('All Trimesters')}</option>
                <option value="1">{tr('1st Trimester (Weeks 1–13)')}</option>
                <option value="2">{tr('2nd Trimester (Weeks 14–27)')}</option>
                <option value="3">{tr('3rd Trimester (Weeks 28–40+)')}</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={villageFilter}
                onChange={(e) => setVillageFilter(e.target.value)}
                className="w-full px-3 py-2.5 text-xs bg-[#FEFAF8] border border-[#C8877A]/20 rounded-xl text-[#2A1525] focus:outline-none focus:border-[#C8877A]"
              >
                <option value="all">{tr('All Areas')}</option>
                {villages.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={riskFilter}
                onChange={(e) => setRiskFilter(e.target.value as 'all' | 'green' | 'yellow' | 'red')}
                className="w-full px-3 py-2.5 text-xs bg-[#FEFAF8] border border-[#C8877A]/20 rounded-xl text-[#2A1525] focus:outline-none focus:border-[#C8877A]"
              >
                <option value="all">{tr('All Statuses')}</option>
                <option value="green">{tr('Normal Care')}</option>
                <option value="yellow">{tr('Needs Extra Care')}</option>
                <option value="red">{tr('High Priority')}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Directory Cards */}
        {loading ? (
          <div className="bg-white/80 rounded-3xl border border-[#C8877A]/15 p-16 text-center">
            <Loader2 className="w-8 h-8 text-[#C8877A] animate-spin mx-auto mb-3" />
            <p className="text-xs font-mono text-[#8A7A82]">Loading registered mothers...</p>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center text-red-700 text-xs flex flex-col items-center gap-2">
            <ShieldAlert className="w-6 h-6" />
            <p>{error}</p>
          </div>
        ) : filteredMothers.length === 0 ? (
          <div className="bg-white/90 rounded-3xl border border-[#C8877A]/15 p-14 text-center space-y-2">
            <Heart className="w-8 h-8 text-[#C8877A] mx-auto opacity-70" />
            <h2 className="font-serif text-lg font-semibold text-[#2A1525]">
              No matching mothers found
            </h2>
            <p className="text-xs text-[#8A7A82]">
              Try clearing your search or filter selections to see all registered mothers.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredMothers.map((mother) => {
              const week = Number(mother.week || 1);
              const tri = getTrimester(week);
              const area = mother.village || mother.district || 'Community Area';
              const riskBadge =
                mother.risk_level === 'red'
                  ? { label: 'High Priority Care', cls: 'bg-rose-100 text-rose-800 border-rose-200' }
                  : mother.risk_level === 'yellow'
                  ? { label: 'Close Monitoring', cls: 'bg-amber-100 text-amber-800 border-amber-200' }
                  : { label: 'Healthy Progress', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' };

              return (
                <Link
                  key={mother.id}
                  href={`/mothers/${mother.id}`}
                  className="group bg-white/95 hover:bg-white rounded-3xl border border-[#C8877A]/20 hover:border-[#C8877A] p-5 shadow-sm hover:shadow-xl transition-all duration-200 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    {/* Card top */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#F5E8E6] to-[#E8B4AC]/50 border border-[#C8877A]/30 flex items-center justify-center font-serif text-lg font-bold text-[#2A1525] shrink-0">
                          {mother.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h2 className="font-serif text-lg font-semibold text-[#2A1525] group-hover:text-[#9E5D52] transition-colors">
                            {mother.name}
                          </h2>
                          <p className="text-[11px] text-[#8A7A82] font-mono">
                            Age {mother.age} • Week {week} (Trimester {tri})
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${riskBadge.cls}`}>
                        {tr(riskBadge.label)}
                      </span>
                      <span className="text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-[#FEFAF8] text-[#2A1525] border border-[#C8877A]/20">
                        ANC {mother.anc_visits_completed ?? 0}/4
                      </span>
                    </div>

                    {/* Details */}
                    <div className="space-y-1.5 text-xs text-[#2A1525]/80 pt-1">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#C8877A] shrink-0" />
                        <span className="truncate">{area}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-[#C8877A] shrink-0" />
                        <span>
                          {mother.edd
                            ? `${tr('Due Date')}: ${mother.edd}`
                            : `${tr('Next ANC')}: ${mother.next_anc || tr('To be scheduled')}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Stethoscope className="w-3.5 h-3.5 text-[#C8877A] shrink-0" />
                        <span className="truncate">
                          {mother.assigned_doctor || tr('OB-GYN Consultation Pending')}
                        </span>
                      </div>
                      {mother.assigned_asha_name && (
                        <div className="flex items-center gap-2">
                          <UserCheck className="w-3.5 h-3.5 text-[#C8877A] shrink-0" />
                          <span className="truncate">ASHA: {mother.assigned_asha_name}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* CTA Footer */}
                  <div className="mt-5 pt-3.5 border-t border-[#C8877A]/10 flex items-center justify-between text-xs font-semibold text-[#9E5D52]">
                    <span>{tr('Open My Official Companion Portal')}</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
