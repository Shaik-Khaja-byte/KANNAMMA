'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  LayoutDashboard,
  Flame,
  Stethoscope,
  Bluetooth,
  BookOpen,
  BookHeart,
  Users,
  LogOut,
  ArrowLeft,
  Heart,
  Sparkles,
  Calendar,
  Phone,
  ShieldAlert,
  Hospital,
  UserCheck,
  Activity,
  Droplet,
  Scale,
  ClipboardCheck,
  FileText,
  Pill,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  RefreshCw,
  ArrowRight,
  Menu,
  X,
} from 'lucide-react';
import {
  getQuotesForTrimester,
  getStageMilestone,
  DANGER_SIGNS,
} from './content';
import DailyHabitStreakCard, {
  DailyHabitRow,
  StreakStats,
} from './components/DailyHabitStreakCard';
import SmartRingDemoCard from './components/SmartRingDemoCard';
import DoctorsCornerSection from './components/DoctorsCornerSection';
import JournalAndCompanionSection, {
  JournalEntryRow,
} from './components/JournalAndCompanionSection';
import {
  useLiveTranslation,
  LanguageSwitcher,
} from '@/components/LiveTranslationContext';

type MotherTab = 'overview' | 'habits' | 'health' | 'ring' | 'guide' | 'journal';

interface PortalPayload {
  mother: {
    id: number;
    name: string;
    age: number;
    week: number;
    lmp: string | null;
    edd: string | null;
    blood_group: string | null;
    bp: string | null;
    hb_level: number | null;
    weight: number | null;
    glucose_level: number | null;
    risk_level: 'green' | 'yellow' | 'red';
    risk_reasons: string | null;
    anc_visits_completed: number | null;
    next_anc: string | null;
    ifa_tablets_given: number | null;
    tt_doses: number | null;
    mcp_card_number: string | null;
    assigned_asha_id: number | null;
    assigned_asha_name: string | null;
    assigned_doctor: string | null;
    nearest_hospital: string | null;
    village: string | null;
    district: string | null;
    address: string | null;
    phone: string | null;
  };
  ashaWorker: {
    id: number;
    name: string;
    phone: string | null;
    worker_id: string | null;
    sector: string | null;
    assigned_village: string | null;
  } | null;
  doctor: {
    id: number;
    name: string;
    specialization: string;
    hospital_name: string;
    hospital_address: string | null;
    contact_number: string | null;
  } | null;
  nearbyHospitals: {
    id: number;
    hospital_name: string;
    address: string | null;
    distance_km: number;
  }[];
  ancCheckups: {
    id: number;
    visit_number: number;
    visit_stage: string;
    checkup_date: string;
    gestational_week: number;
    bp_systolic: number;
    bp_diastolic: number;
    hb_level: number | null;
    weight_kg: number | null;
    td_dose_given: string;
    ifa_tablets_given: number;
    recorded_by: string;
    next_anc_date: string | null;
  }[];
  appointments: {
    id: number;
    date: string;
    time: string;
    type: string;
    assigned_doctor: string | null;
    status: string;
  }[];
  reports: {
    id: number;
    category: string;
    file_name: string;
    date: string;
    verified: number;
    notes: string | null;
  }[];
  prescriptions: {
    id: number;
    doctor_signature: string | null;
    date: string;
    diet_notes: string | null;
    medicines: {
      name: string;
      dosage: string | null;
      duration: string | null;
      instructions: string | null;
    }[];
  }[];
  habits: DailyHabitRow[];
  streakStats: StreakStats;
  journalEntries: JournalEntryRow[];
  today: string;
}

const MENU_ITEMS: { id: MotherTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'My Sanctuary', icon: LayoutDashboard },
  { id: 'habits', label: 'Daily Care & Streak', icon: Flame },
  { id: 'health', label: 'Health & ANC Profile', icon: Stethoscope },
  { id: 'ring', label: 'Smart Ring Companion', icon: Bluetooth },
  { id: 'guide', label: "Doctor's Corner", icon: BookOpen },
  { id: 'journal', label: 'Journal & Support', icon: BookHeart },
];

function getInitials(name?: string): string {
  if (!name) return 'M';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getClientTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computeEddCountdown(edd: string | null, week: number, todayStr: string): string {
  if (edd && /^\d{4}-\d{2}-\d{2}$/.test(edd)) {
    const [ey, em, ed] = edd.split('-').map(Number);
    const [ty, tm, td] = todayStr.split('-').map(Number);
    const diffDays = Math.round(
      (Date.UTC(ey, em - 1, ed) - Date.UTC(ty, tm - 1, td)) / 86400000
    );
    if (diffDays > 0) {
      const weeksLeft = Math.floor(diffDays / 7);
      const remDays = diffDays % 7;
      return weeksLeft > 0
        ? `${weeksLeft}w ${remDays}d to Due Date`
        : `${diffDays} days to Due Date`;
    }
    if (diffDays === 0) return 'Estimated Due Date is Today';
    return 'Full Term • Ready for Safe Delivery';
  }
  const remWeeks = Math.max(0, 40 - week);
  return remWeeks > 0 ? `~${remWeeks} weeks remaining` : 'Full Term';
}

export default function MotherOfficialPortalPage() {
  const { tr } = useLiveTranslation();
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const motherId = Number(params?.id);

  const initialTabParam = searchParams.get('tab') as MotherTab | null;
  const validTab = MENU_ITEMS.some((m) => m.id === initialTabParam)
    ? (initialTabParam as MotherTab)
    : 'overview';

  const [activeTab, setActiveTab] = useState<MotherTab>(validTab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [data, setData] = useState<PortalPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [sosSending, setSosSending] = useState(false);
  const [sosBanner, setSosBanner] = useState<string | null>(null);

  useEffect(() => {
    if (initialTabParam && MENU_ITEMS.some((m) => m.id === initialTabParam)) {
      setActiveTab(initialTabParam);
    }
  }, [initialTabParam]);

  const handleSelectTab = (tab: MotherTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    router.replace(`/mothers/${motherId}?tab=${tab}`, { scroll: false });
  };

  const loadPortal = useCallback(async () => {
    if (!Number.isFinite(motherId) || motherId <= 0) {
      setError('Invalid mother profile URL');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const localToday = getClientTodayISO();
      const res = await fetch(`/api/mothers/${motherId}/portal?today=${localToday}`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Could not load mother profile');
      }
      const payload: PortalPayload = await res.json();
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [motherId]);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  const handleTriggerSos = async () => {
    if (!data || sosSending) return;
    setSosSending(true);
    setSosBanner(null);
    try {
      const { mother, ashaWorker, doctor, nearbyHospitals } = data;
      const hospitalName =
        doctor?.hospital_name ||
        mother.nearest_hospital ||
        nearbyHospitals[0]?.hospital_name ||
        'District Referral Maternity Hospital';
      await Promise.all([
        fetch('/api/referrals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mother_id: mother.id,
            mother_name: mother.name,
            reason: `Urgent SOS help requested directly by ${mother.name} (Week ${mother.week}) from Mother Companion Portal.`,
            source_phc: mother.village ? `${mother.village} Community` : 'Mother Portal',
            target_hospital: hospitalName,
            doctor_in_charge: mother.assigned_doctor || doctor?.name || 'Duty OB-GYN',
            escort_asha: mother.assigned_asha_name || ashaWorker?.name || 'ASHA Companion',
            status: 'initiated',
            eta_minutes: 20,
          }),
        }),
        fetch('/api/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sender_type: 'asha',
            sender_id: String(ashaWorker?.id || mother.assigned_asha_id || 'mother'),
            recipient_id: String(ashaWorker?.id || '1'),
            recipient_name: ashaWorker?.name || mother.assigned_asha_name || 'ASHA Hub',
            recipient_type: 'asha',
            content: `SOS ALERT from ${mother.name} (Week ${mother.week}, ${mother.village || 'Area N/A'}): Mother requested urgent assistance via Kannamma Mother Portal.`,
            module: 'anc',
          }),
        }),
      ]);
      setSosBanner(
        `Urgent help alert sent to ${ashaWorker?.name || mother.assigned_asha_name || 'your care team'} and logged at ${hospitalName}.`
      );
    } catch {
      setSosBanner('Could not submit alert online — please call your ASHA worker or 108 directly.');
    } finally {
      setSosSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FEFAF8] flex flex-col items-center justify-center p-6">
        <Loader2 className="w-9 h-9 text-[#C8877A] animate-spin mb-3" />
        <p className="text-xs font-mono text-[#8A7A82]">Preparing your personal companion space...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#FEFAF8] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <ShieldAlert className="w-10 h-10 text-rose-500" />
        <h1 className="font-serif text-2xl font-semibold text-[#2A1525]">
          {error || 'Mother profile unavailable'}
        </h1>
        <Link
          href="/mothers"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2A1525] text-white text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Mothers Directory</span>
        </Link>
      </div>
    );
  }

  const {
    mother,
    ashaWorker,
    doctor,
    nearbyHospitals,
    ancCheckups,
    appointments,
    reports,
    prescriptions,
    habits,
    streakStats,
    journalEntries,
    today,
  } = data;

  const firstName = mother.name.split(' ')[0] || mother.name;
  const week = Number(mother.week || 1);
  const progressPct = Math.min(100, Math.round((week / 40) * 100));
  const stage = getStageMilestone(week);
  const quotes = getQuotesForTrimester(week);
  const currentQuote = quotes[quoteIdx % quotes.length];
  const countdownText = computeEddCountdown(mother.edd, week, today);

  const nextScheduledApt = appointments.find((a) => a.status === 'scheduled');
  const nextAncDisplay = nextScheduledApt
    ? `${nextScheduledApt.date} at ${nextScheduledApt.time} (${nextScheduledApt.type})`
    : mother.next_anc || 'Speak with your ASHA worker to schedule next checkup';

  const ashaPhone = ashaWorker?.phone || null;
  const ashaDisplayName = ashaWorker?.name || mother.assigned_asha_name || 'Assigned ASHA Worker';
  const currentMenuItem = MENU_ITEMS.find((m) => m.id === activeTab) || MENU_ITEMS[0];

  const todayHabit = habits.find((h) => h.habit_date === today);
  const todayTasksDone = Number(todayHabit?.completed_count || 0);

  return (
    <div className="min-h-screen bg-[#FEFAF8] text-[#2A1525] font-sans flex flex-col lg:flex-row relative">
      {/* Subtle warm ambient glows */}
      <div className="fixed top-0 right-0 w-[400px] h-[400px] bg-[#DCC9F2]/15 rounded-full blur-[100px] pointer-events-none" />
      <div className="fixed bottom-0 left-0 w-[500px] h-[500px] bg-[#F5E8E6]/30 rounded-full blur-[120px] pointer-events-none" />

      {/* ── DESKTOP FIXED LEFT SIDEBAR (Matching ASHA Command Center Aesthetic) ── */}
      <aside className="hidden lg:flex w-72 bg-[#2A1525] text-[#FEFAF8] flex-col shrink-0 p-6 border-r border-white/[0.05] relative z-20 lg:sticky lg:top-0 lg:h-screen">
        {/* Brand */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#C8877A] to-[#D8A48F] flex items-center justify-center font-serif text-lg font-bold text-white shadow-[0_4px_15px_rgba(200,135,122,0.3)]">
            K
          </div>
          <div>
            <h1 className="font-serif text-lg font-semibold tracking-wider bg-gradient-to-r from-[#FEFAF8] to-[#D8A48F] bg-clip-text text-transparent">
              KANNAMMA
            </h1>
            <p className="text-[10px] tracking-widest text-[#D8A48F] uppercase font-medium">
              {tr('Mother Companion')}
            </p>
          </div>
        </div>

        {/* Mother Profile Card */}
        <div className="bg-white/[0.04] border border-white/[0.08] rounded-2xl p-4 mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#C8877A] to-[#D8A48F] flex items-center justify-center text-xs font-bold text-[#2A1525]">
              {getInitials(mother.name)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">{mother.name}</p>
              <p className="text-[10px] text-[#D8A48F] font-mono truncate">
                {tr(`Week ${week}`)} • {tr(`Trimester ${stage.trimester}`)}
              </p>
            </div>
          </div>
          <div className="border-t border-white/[0.06] pt-2 mt-2 flex flex-col gap-1 text-[11px] text-[#FEFAF8]/65">
            <div className="flex justify-between gap-2">
              <span>{tr('Area')}:</span>
              <span className="font-medium text-white truncate">
                {mother.village || mother.district || tr('Community')}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span>{tr('ANC Visits')}:</span>
              <span className="font-medium text-white">
                {mother.anc_visits_completed ?? 0} / 4
              </span>
            </div>
            <div className="flex justify-between">
              <span>{tr('Care Streak')}:</span>
              <span className="font-medium text-[#D8A48F]">
                🔥 {streakStats.currentStreak} {tr(streakStats.currentStreak === 1 ? 'Day' : 'Days')}
              </span>
            </div>
          </div>
        </div>

        {/* Sidebar Navigation Items */}
        <nav className="flex-1 space-y-1 overflow-y-auto">
          {MENU_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all text-left cursor-pointer ${
                  isActive
                    ? 'bg-[#C8877A] text-white shadow-[0_4px_12px_rgba(200,135,122,0.25)]'
                    : 'text-[#FEFAF8]/70 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tr(item.label)}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Links */}
        <div className="border-t border-white/[0.06] pt-4 space-y-2">
          <Link
            href="/mothers"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs bg-white/[0.05] hover:bg-white/[0.1] text-[#FEFAF8]/85 transition-all"
          >
            <Users className="w-3.5 h-3.5 text-[#D8A48F]" />
            <span>{tr('Switch Mother Profile')}</span>
          </Link>
          <Link
            href="/login"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs text-[#FEFAF8]/60 hover:text-white hover:bg-white/[0.05] transition-all"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{tr('Back to Role Selection')}</span>
          </Link>
        </div>
      </aside>

      {/* ── MOBILE DRAWER NAVIGATION ── */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 bg-[#2A1525] text-[#FEFAF8] p-6 flex flex-col h-full shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <span className="font-serif text-lg font-semibold text-white">KANNAMMA</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1">
              {MENU_ITEMS.map((item) => {
                const isActive = activeTab === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-left ${
                      isActive
                        ? 'bg-[#C8877A] text-white'
                        : 'text-[#FEFAF8]/75 hover:bg-white/[0.05]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-white/10 pt-4 space-y-2">
              <Link
                href="/mothers"
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs bg-white/10 text-white"
              >
                <Users className="w-3.5 h-3.5" />
                <span>All Mothers</span>
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* ── MAIN WORKSPACE CONTAINER ── */}
      <div className="flex-1 flex flex-col relative z-10 overflow-x-hidden min-h-screen">
        {/* Sticky Top Operational Header */}
        <header className="bg-white/85 backdrop-blur-md border-b border-[#C8877A]/15 px-4 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-xl bg-[#FDF2F0] border border-[#C8877A]/25 text-[#2A1525]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <h2 className="font-serif text-lg lg:text-xl font-bold text-[#2A1525]">
                {tr(currentMenuItem.label)}
              </h2>
              <p className="text-[11px] text-[#8A7A82] hidden sm:block">
                {mother.name} • {tr(`Week ${week}`)} • {tr(countdownText)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <LanguageSwitcher />
            {ashaPhone && (
              <a
                href={`tel:${ashaPhone}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#FEFAF8] hover:bg-[#F5E8E6] text-[#2A1525] border border-[#C8877A]/25 px-3 py-1.5 rounded-full"
              >
                <Phone className="w-3.5 h-3.5 text-[#C8877A]" />
                <span className="hidden sm:inline">{tr('Call')} {ashaDisplayName.split(' ')[0]}</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleTriggerSos}
              disabled={sosSending}
              className="inline-flex items-center gap-1.5 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 rounded-full shadow-sm cursor-pointer disabled:opacity-60"
            >
              {sosSending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5" />
              )}
              <span>{tr('Quick SOS Help')}</span>
            </button>
          </div>
        </header>

        {/* Active Tab Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {sosBanner && (
            <div className="bg-rose-50 border border-rose-200 text-rose-900 rounded-2xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{sosBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setSosBanner(null)}
                className="text-[11px] font-bold underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* ─── TAB 1: MY SANCTUARY (OVERVIEW) ─── */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Warm Intimate Hero Banner */}
              <section className="bg-gradient-to-br from-[#2A1525] via-[#3F1F36] to-[#2A1525] text-[#FEFAF8] rounded-3xl p-6 sm:p-8 shadow-xl border border-white/10 relative overflow-hidden">
                <div
                  className="pointer-events-none absolute -right-16 -top-16 w-72 h-72 rounded-full opacity-25"
                  style={{ background: 'radial-gradient(circle, #E8B4AC 0%, transparent 70%)' }}
                />
                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-8 space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full bg-[#C8877A]/25 text-[#E8B4AC] border border-[#C8877A]/35">
                        <Heart className="w-3.5 h-3.5 fill-current" />
                        <span>{tr(stage.trimesterLabel)}</span>
                      </span>
                      <span className="text-[11px] font-mono px-3 py-1 rounded-full bg-white/10 text-white">
                        {tr(`Week ${week} of 40`)} • {tr(countdownText)}
                      </span>
                    </div>

                    <h1 className="font-serif text-2xl sm:text-4xl font-semibold tracking-tight leading-tight">
                      {tr(`You're doing great, ${firstName}. You are the source of life.`)}
                    </h1>

                    {/* Rotating maternal quote */}
                    <div className="bg-white/10 backdrop-blur border border-white/15 rounded-2xl p-4 flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-[10px] font-mono uppercase tracking-widest text-[#E8B4AC] flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> {tr(`Gentle Thought for Week ${week}`)}
                        </p>
                        <p className="text-xs sm:text-sm italic text-[#FEFAF8]/95 leading-relaxed">
                          &ldquo;{tr(currentQuote)}&rdquo;
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setQuoteIdx((i) => i + 1)}
                        title={tr('Show another comforting quote')}
                        className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-[#E8B4AC] shrink-0 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Week Progress Card */}
                  <div className="lg:col-span-4 bg-white/10 backdrop-blur border border-white/15 rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#E8B4AC] font-medium">{tr('Pregnancy Journey')}</span>
                      <span className="font-mono font-bold text-white">{progressPct}%</span>
                    </div>
                    <div className="h-2.5 bg-white/15 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#E8B4AC] to-[#C8877A] rounded-full transition-all duration-500"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                      <div className="bg-white/10 rounded-xl p-2.5">
                        <span className="text-[10px] text-[#E8B4AC] block">{tr('LMP')}</span>
                        <span className="font-mono font-semibold text-white">
                          {mother.lmp || tr('Recorded')}
                        </span>
                      </div>
                      <div className="bg-white/10 rounded-xl p-2.5">
                        <span className="text-[10px] text-[#E8B4AC] block">{tr('Due Date (EDD)')}</span>
                        <span className="font-mono font-semibold text-white">
                          {mother.edd || tr('Tracking')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Upcoming Reminders & Care Team Strip */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white border border-[#C8877A]/20 rounded-2xl p-4 shadow-sm flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-[#FDF2F0] text-[#9E5D52] shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#8A7A82]">
                      {tr('Next ANC Checkup Reminder')}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-[#2A1525] mt-0.5">
                      {tr(nextAncDisplay)}
                    </p>
                    <p className="text-[11px] text-[#8A7A82] mt-0.5">
                      {tr('Completed Milestones')}: <strong>{mother.anc_visits_completed ?? 0} / 4</strong>
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#C8877A]/20 rounded-2xl p-4 shadow-sm flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-[#FDF2F0] text-[#9E5D52] shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#8A7A82]">
                      {tr('Your ASHA Companion')}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-[#2A1525] mt-0.5">
                      {ashaDisplayName}
                    </p>
                    <p className="text-[11px] text-[#8A7A82] mt-0.5">
                      {ashaPhone
                        ? `${tr('Phone')}: ${ashaPhone}`
                        : ashaWorker?.sector || mother.village || tr('Community PHC')}
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#C8877A]/20 rounded-2xl p-4 shadow-sm flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-[#FDF2F0] text-[#9E5D52] shrink-0">
                    <Hospital className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#8A7A82]">
                      {tr('Doctor & Maternity Facility')}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-[#2A1525] mt-0.5">
                      {doctor?.name || mother.assigned_doctor || tr('OB-GYN To Be Assigned')}
                    </p>
                    <p className="text-[11px] text-[#8A7A82] mt-0.5 truncate max-w-[230px]">
                      {doctor?.hospital_name ||
                        mother.nearest_hospital ||
                        nearbyHospitals[0]?.hospital_name ||
                        tr('Community Health Facility')}
                    </p>
                  </div>
                </div>
              </section>

              {/* Quick Navigation Cards to Focused Views */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => handleSelectTab('habits')}
                  className="text-left bg-white hover:bg-[#FDF2F0]/50 border border-[#C8877A]/20 hover:border-[#C8877A] rounded-2xl p-5 shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="p-2 rounded-xl bg-orange-50 text-orange-600">
                        <Flame className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-mono font-bold text-[#9E5D52] bg-[#F5E8E6] px-2.5 py-0.5 rounded-full">
                        🔥 {streakStats.currentStreak}d {tr('Streak')}
                      </span>
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[#2A1525]">
                      {tr('Daily Care Checklist')}
                    </h3>
                    <p className="text-xs text-[#8A7A82]">
                      {`${todayTasksDone}/3 `}
                      {tr('core care tasks completed today. Keep your fire streak alive!')}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#9E5D52]">
                    {tr('Open Checklist & Calendar')} <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectTab('health')}
                  className="text-left bg-white hover:bg-[#FDF2F0]/50 border border-[#C8877A]/20 hover:border-[#C8877A] rounded-2xl p-5 shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="p-2 rounded-xl bg-rose-50 text-[#9E5D52]">
                        <Stethoscope className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-mono font-semibold text-[#2A1525] bg-[#FEFAF8] border border-[#C8877A]/20 px-2.5 py-0.5 rounded-full">
                        BP {mother.bp || '120/80'}
                      </span>
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[#2A1525]">
                      {tr('My Health & ANC Profile')}
                    </h3>
                    <p className="text-xs text-[#8A7A82]">
                      {tr(`${ancCheckups.length} ANC visits, ${prescriptions.length} prescriptions and ${reports.length} lab reports synced.`)}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#9E5D52]">
                    {tr('View Clinical Profile')} <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectTab('journal')}
                  className="text-left bg-white hover:bg-[#FDF2F0]/50 border border-[#C8877A]/20 hover:border-[#C8877A] rounded-2xl p-5 shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="p-2 rounded-xl bg-purple-50 text-purple-700">
                        <BookHeart className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-mono font-semibold text-[#2A1525] bg-[#FEFAF8] border border-[#C8877A]/20 px-2.5 py-0.5 rounded-full">
                        {journalEntries.length} {tr('Entries')}
                      </span>
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[#2A1525]">
                      {tr('Journal & Support Chat')}
                    </h3>
                    <p className="text-xs text-[#8A7A82]">
                      {tr('Write private reflections or talk with your empathetic maternal support companion.')}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#9E5D52]">
                    {tr('Open Sanctuary Journal')} <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              </section>

              {/* Stage Focus Snippet */}
              <section className="bg-white border border-[#C8877A]/20 rounded-2xl p-5 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#9E5D52] font-bold">
                    {tr(`Week ${week}`)} • {tr("Baby's Growth Focus")}
                  </p>
                  <p className="text-xs sm:text-sm text-[#2A1525] mt-1 leading-relaxed">
                    {tr(stage.babyFocus)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#9E5D52] font-bold">
                    {tr('Your Care Focus')}
                  </p>
                  <p className="text-xs sm:text-sm text-[#2A1525] mt-1 leading-relaxed">
                    {tr(stage.motherFocus)}
                  </p>
                </div>
              </section>
            </div>
          )}

          {/* ─── TAB 2: DAILY CARE & FIRE STREAK CALENDAR ─── */}
          {activeTab === 'habits' && (
            <DailyHabitStreakCard
              motherId={mother.id}
              habits={habits}
              streakStats={streakStats}
              todayStr={today}
              onHabitsUpdated={(updatedHabits, updatedStats) => {
                setData((prev) =>
                  prev ? { ...prev, habits: updatedHabits, streakStats: updatedStats } : prev
                );
              }}
            />
          )}

          {/* ─── TAB 3: HER HEALTH & ANC PROFILE ─── */}
          {activeTab === 'health' && (
            <section className="bg-white/95 rounded-3xl border border-[#C8877A]/20 shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-[#FEFAF8] to-[#FDF2F0] px-6 py-5 border-b border-[#C8877A]/15 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9E5D52]">
                    <Stethoscope className="w-4 h-4" />
                    <span>{tr('Her Health & Pregnancy Profile')}</span>
                  </div>
                  <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#2A1525] mt-1">
                    {tr('Live Clinical Summary & Antenatal History')}
                  </h2>
                </div>
                {mother.mcp_card_number && (
                  <span className="text-xs font-mono bg-white border border-[#C8877A]/25 px-3 py-1 rounded-full text-[#2A1525]">
                    {tr('MCP Card')}: <strong>{mother.mcp_card_number}</strong>
                  </span>
                )}
              </div>

              <div className="p-6 space-y-6">
                {/* Vitals Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-3.5">
                    <span className="text-[10px] font-mono uppercase text-[#8A7A82] flex items-center gap-1">
                      <Activity className="w-3 h-3 text-[#C8877A]" /> {tr('Blood Pressure')}
                    </span>
                    <p className="font-mono text-lg font-bold text-[#2A1525] mt-1">
                      {mother.bp || '120/80'}
                    </p>
                  </div>
                  <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-3.5">
                    <span className="text-[10px] font-mono uppercase text-[#8A7A82] flex items-center gap-1">
                      <Droplet className="w-3 h-3 text-[#C8877A]" /> {tr('Hemoglobin')}
                    </span>
                    <p className="font-mono text-lg font-bold text-[#2A1525] mt-1">
                      {mother.hb_level ? `${mother.hb_level} g/dL` : tr('Pending')}
                    </p>
                  </div>
                  <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-3.5">
                    <span className="text-[10px] font-mono uppercase text-[#8A7A82] flex items-center gap-1">
                      <Scale className="w-3 h-3 text-[#C8877A]" /> {tr('Weight')}
                    </span>
                    <p className="font-mono text-lg font-bold text-[#2A1525] mt-1">
                      {mother.weight ? `${mother.weight} kg` : tr('Pending')}
                    </p>
                  </div>
                  <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-3.5">
                    <span className="text-[10px] font-mono uppercase text-[#8A7A82]">{tr('Blood Group')}</span>
                    <p className="font-mono text-lg font-bold text-[#2A1525] mt-1">
                      {mother.blood_group || 'O+'}
                    </p>
                  </div>
                  <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-3.5">
                    <span className="text-[10px] font-mono uppercase text-[#8A7A82]">{tr('IFA / Td Doses')}</span>
                    <p className="font-mono text-lg font-bold text-[#2A1525] mt-1">
                      {mother.ifa_tablets_given ?? 0} / {mother.tt_doses ?? 0}
                    </p>
                  </div>
                </div>

                {/* Milestones + Danger Signs */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-5 space-y-3">
                    <h3 className="font-serif text-lg font-semibold text-[#2A1525]">
                      {tr(`What is Happening at Week ${week}`)}
                    </h3>
                    <div className="space-y-2 text-xs text-[#2A1525]/90 leading-relaxed">
                      <p>
                        <strong className="text-[#9E5D52]">{tr("Baby's Milestone")}:</strong>{' '}
                        {tr(stage.babyFocus)}
                      </p>
                      <p>
                        <strong className="text-[#9E5D52]">{tr('Your Care Focus')}:</strong>{' '}
                        {tr(stage.motherFocus)}
                      </p>
                    </div>
                  </div>

                  <div className="bg-rose-50/60 border border-rose-200 rounded-2xl p-5 space-y-2.5">
                    <h3 className="font-serif text-lg font-semibold text-rose-950 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      <span>{tr('Danger Signs — Contact Care Immediately If You Notice:')}</span>
                    </h3>
                    <ul className="space-y-1.5">
                      {DANGER_SIGNS.map((sign, i) => (
                        <li key={i} className="text-xs text-rose-900 flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                          <span>{tr(sign)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* ANC Checkups + Prescriptions + Reports */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-4 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#2A1525] flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-[#C8877A]" />
                      <span>{tr('ANC Checkups')} ({ancCheckups.length})</span>
                    </h4>
                    {ancCheckups.length === 0 ? (
                      <p className="text-xs text-[#8A7A82] py-4">
                        {tr('No ANC checkups logged yet. Your first ANC checkup will appear here.')}
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {ancCheckups.map((c) => (
                          <div
                            key={c.id}
                            className="bg-white border border-[#C8877A]/15 rounded-xl p-3 text-xs space-y-1"
                          >
                            <div className="flex justify-between font-semibold text-[#2A1525]">
                              <span>{tr(c.visit_stage)}</span>
                              <span className="font-mono text-[10px] text-[#8A7A82]">
                                {c.checkup_date}
                              </span>
                            </div>
                            <p className="text-[11px] font-mono text-[#8A7A82]">
                              BP {c.bp_systolic}/{c.bp_diastolic} • Hb {c.hb_level ?? '-'} •{' '}
                              {c.td_dose_given}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-4 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#2A1525] flex items-center gap-1.5">
                      <Pill className="w-4 h-4 text-[#C8877A]" />
                      <span>{tr('Doctor Prescriptions')} ({prescriptions.length})</span>
                    </h4>
                    {prescriptions.length === 0 ? (
                      <p className="text-xs text-[#8A7A82] py-4">
                        {tr('No prescriptions issued yet. Medicines prescribed by your OB-GYN appear here.')}
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {prescriptions.map((p) => (
                          <div
                            key={p.id}
                            className="bg-white border border-[#C8877A]/15 rounded-xl p-3 text-xs space-y-1"
                          >
                            <div className="flex justify-between font-semibold text-[#2A1525]">
                              <span>{p.doctor_signature || tr('Attending Doctor')}</span>
                              <span className="font-mono text-[10px] text-[#8A7A82]">{p.date}</span>
                            </div>
                            {p.diet_notes && (
                              <p className="text-[11px] text-[#9E5D52]">{tr(p.diet_notes)}</p>
                            )}
                            {p.medicines.length > 0 && (
                              <p className="text-[11px] text-[#8A7A82]">
                                {p.medicines
                                  .map((m) => `${m.name}${m.dosage ? ` (${m.dosage})` : ''}`)
                                  .join(', ')}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-4 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#2A1525] flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-[#C8877A]" />
                      <span>{tr('Lab Reports')} ({reports.length})</span>
                    </h4>
                    {reports.length === 0 ? (
                      <p className="text-xs text-[#8A7A82] py-4">
                        {tr('No uploaded lab reports yet. Scans and blood reports will appear here.')}
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {reports.map((r) => (
                          <div
                            key={r.id}
                            className="bg-white border border-[#C8877A]/15 rounded-xl p-3 text-xs space-y-1"
                          >
                            <div className="flex justify-between items-center gap-2">
                              <span className="font-semibold text-[#2A1525] truncate">
                                {r.file_name}
                              </span>
                              <span
                                className={`text-[9px] font-mono px-2 py-0.5 rounded-full ${
                                  r.verified
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {r.verified ? tr('Verified') : tr('Pending')}
                              </span>
                            </div>
                            <p className="text-[10px] font-mono text-[#8A7A82]">
                              {r.category.toUpperCase()} • {r.date}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ─── TAB 4: SMART RING COMPANION (DEMO) ─── */}
          {activeTab === 'ring' && <SmartRingDemoCard />}

          {/* ─── TAB 5: DOCTOR'S CORNER & PREGNANCY GUIDE ─── */}
          {activeTab === 'guide' && <DoctorsCornerSection week={week} />}

          {/* ─── TAB 6: PRIVATE JOURNAL & EMOTIONAL SUPPORT COMPANION ─── */}
          {activeTab === 'journal' && (
            <JournalAndCompanionSection
              motherId={mother.id}
              motherName={mother.name}
              week={week}
              todayStr={today}
              initialEntries={journalEntries}
            />
          )}
        </main>
      </div>
    </div>
  );
}
