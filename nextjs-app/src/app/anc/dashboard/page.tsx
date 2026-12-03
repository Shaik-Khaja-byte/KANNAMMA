'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Users,
  AlertOctagon,
  Calendar,
  Activity,
  ArrowRight,
  ShieldAlert,
  CheckCircle2,
  Clock,
  Stethoscope,
  ClipboardCheck
} from 'lucide-react';
import { useAncData, RealAncMother } from '../components/AncDataContext';
import { useLanguage } from '../components/LanguageContext';
import AncCheckupModal from '../components/AncCheckupModal';

export default function AncDashboard() {
  const { mothers, checkups, appointments, referrals, todayStr, loading, updateReferralStatus } =
    useAncData();
  const { t, lang } = useLanguage();
  const [checkupMother, setCheckupMother] = useState<RealAncMother | null>(null);

  const totalMothersCount = mothers.length;
  const highRiskCount = mothers.filter((m) => m.riskLevel === 'red').length;
  const yellowRiskCount = mothers.filter((m) => m.riskLevel === 'yellow').length;
  const totalCompletedCheckups = mothers.reduce((sum, m) => sum + m.ancVisitsCompleted, 0);
  const overdueMothers = mothers.filter((m) => m.visitStatus === 'overdue');
  const dueSoonMothers = mothers.filter((m) => m.visitStatus === 'due_soon');
  const todaysVisitsCount = appointments.filter(
    (apt) => apt.date === todayStr && apt.status === 'scheduled'
  ).length;
  const activeReferrals = referrals.filter((ref) => ref.status !== 'admitted');

  const handleAdvanceReferral = (id: string, currentStatus: string) => {
    if (currentStatus === 'initiated') {
      updateReferralStatus(id, 'dispatched', 'Ambulance 108 dispatched from District Hub.');
    } else if (currentStatus === 'dispatched') {
      updateReferralStatus(id, 'en_route', 'Patient in transit, vitals stable, moving to hospital.');
    } else if (currentStatus === 'en_route') {
      updateReferralStatus(id, 'admitted', 'Patient admitted at emergency OB-GYN wing.');
    }
  };

  return (
    <div className="space-y-6">
      {checkupMother && (
        <AncCheckupModal mother={checkupMother} onClose={() => setCheckupMother(null)} />
      )}

      {/* Header Greeting */}
      <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-serif font-bold text-[#2A1525] tracking-tight">
            {lang === 'en' ? 'ANC Center Operations' : t('dashboard')}
          </h2>
          <p className="text-xs text-[#8A7A82] font-mono">
            RMNCH+A Antenatal Care Hub • Live MySQL Sync with ASHA & Doctor Portals
          </p>
        </div>
        <div className="text-[11px] font-mono text-[#8A7A82] bg-white border border-[#C8877A]/15 px-3 py-1.5 rounded-xl shadow-sm self-start md:self-auto">
          Today: <span className="font-bold text-[#2A1525]">{todayStr}</span>
        </div>
      </div>

      {/* Primary Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#C8877A]/10 rounded-2xl p-5 shadow-sm">
          <div className="flex justify-between items-start">
            <span className="text-[11px] font-bold text-[#8A7A82] uppercase tracking-wider">
              {t('totalMothers')}
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#C8877A]/10 flex items-center justify-center text-[#C8877A]">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-serif font-bold text-[#2A1525]">
              {loading ? '—' : totalMothersCount}
            </span>
            <span className="text-[10px] font-mono text-[#8A7A82]">
              {totalCompletedCheckups} total ANC visits logged
            </span>
          </div>
          <p className="text-[10px] text-[#8A7A82] mt-1">Synced directly with ASHA registry</p>
        </div>

        <div className="bg-white border border-amber-500/15 rounded-2xl p-5 shadow-sm">
          <div className="flex justify-between items-start">
            <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">
              Overdue / Due Soon ANC
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-700">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-serif font-bold text-amber-700">
              {overdueMothers.length}
            </span>
            <span className="text-[10px] font-mono text-[#8A7A82]">
              overdue • {dueSoonMothers.length} due within 7d • {todaysVisitsCount} today
            </span>
          </div>
          <p className="text-[10px] text-amber-700/80 mt-1">Requires checkup scheduling or follow-up</p>
        </div>

        <div className="bg-white border border-red-500/15 rounded-2xl p-5 shadow-sm">
          <div className="flex justify-between items-start">
            <span className="text-[11px] font-bold text-red-600 uppercase tracking-wider">
              {t('highRiskCases')}
            </span>
            <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center text-red-600">
              <AlertOctagon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-serif font-bold text-red-600">{highRiskCount}</span>
            <span className="text-xs font-bold text-[#8A7A82] font-mono">
              / {highRiskCount + yellowRiskCount} elevated
            </span>
          </div>
          <p className="text-[10px] text-red-500/80 mt-1">Flagged via clinical thresholds</p>
        </div>

        <div className="bg-[#1C0B18] border border-white/[0.04] rounded-2xl p-5 shadow-sm text-[#FEFAF8]">
          <div className="flex justify-between items-start">
            <span className="text-[11px] font-bold text-[#E8B4AC] uppercase tracking-wider">
              {t('emergencyReferrals')}
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#C8877A]/25 flex items-center justify-center text-[#E8B4AC]">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-serif font-bold text-white">{activeReferrals.length}</span>
            <span className="text-[10px] font-mono text-[#E8B4AC]/80">
              {checkups.length} structured checkups
            </span>
          </div>
          <p className="text-[10px] text-[#8A7A82] mt-1">Active facility & doctor escalations</p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Overdue & Due ANC Checkup Queue */}
          <div className="bg-white border border-[#C8877A]/10 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-[#C8877A]/10 flex justify-between items-center bg-[#FEFAF8]">
              <div>
                <h3 className="text-sm font-serif font-bold text-[#2A1525]">
                  ANC Visit Milestone Tracker & Checkup Queue
                </h3>
                <p className="text-[10px] text-[#8A7A82]">
                  Log structured ANC checkups to sync visit counts (X/4), vitals, and risk status immediately.
                </p>
              </div>
              <Link
                href="/anc/mothers"
                className="text-[11px] font-bold text-[#C8877A] hover:underline flex items-center gap-0.5"
              >
                Full Registry <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FEFAF8] border-b border-[#C8877A]/10 text-[10px] font-bold text-[#8A7A82] uppercase tracking-wider">
                    <th className="px-5 py-3">Mother</th>
                    <th className="px-5 py-3">ANC Visits</th>
                    <th className="px-5 py-3">Next Due / Status</th>
                    <th className="px-5 py-3">Vitals & Risk</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C8877A]/10 text-xs">
                  {mothers.slice(0, 8).map((m) => (
                    <tr key={m.id} className="hover:bg-[#FEFAF8]/60">
                      <td className="px-5 py-3.5">
                        <span className="font-bold text-[#2A1525] block">{m.name}</span>
                        <span className="text-[10px] text-[#8A7A82]">
                          Wk {m.week} • {m.village || 'Area N/A'} • {m.assignedDoctor || 'Doctor Unassigned'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono font-bold text-[#2A1525]">
                        {m.ancVisitsCompleted} / 4
                        <span className="block text-[9px] font-normal text-[#8A7A82]">
                          TT: {m.ttDoses} • IFA: {m.ifaTabletsGiven}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="block text-[11px] font-mono text-[#2A1525]">
                          {m.nextVisitDate || 'Not scheduled'}
                        </span>
                        <span
                          className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                            m.visitStatus === 'overdue'
                              ? 'bg-red-100 text-red-700'
                              : m.visitStatus === 'due_soon'
                              ? 'bg-amber-100 text-amber-800'
                              : m.visitStatus === 'unscheduled'
                              ? 'bg-gray-100 text-gray-600'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {m.visitStatus.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="font-mono text-[11px] block">
                          BP {m.bp} • Hb {m.hbLevel}
                        </span>
                        <span
                          className={`text-[9px] font-bold uppercase ${
                            m.riskLevel === 'red'
                              ? 'text-red-600'
                              : m.riskLevel === 'yellow'
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {m.riskLevel} risk
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => setCheckupMother(m)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#2A1525] hover:bg-[#3e2036] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5 text-[#D8A48F]" /> Checkup
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Active Emergency Dispatch Logs */}
          <div className="bg-white border border-[#C8877A]/10 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-[#C8877A]/10 flex justify-between items-center bg-[#FEFAF8]">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-red-600" />
                <h3 className="text-sm font-serif font-bold text-[#2A1525]">Active Emergency Dispatch Logs</h3>
              </div>
              <Link
                href="/anc/referrals"
                className="text-[11px] font-bold text-[#C8877A] hover:underline flex items-center gap-0.5"
              >
                Manage Referrals <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="p-5 divide-y divide-[#C8877A]/10">
              {activeReferrals.length === 0 ? (
                <div className="py-6 text-center">
                  <CheckCircle2 className="w-7 h-7 text-green-500 mx-auto mb-2 opacity-75" />
                  <p className="text-xs text-[#2A1525] font-bold">No active emergency dispatches</p>
                </div>
              ) : (
                activeReferrals.map((ref) => (
                  <div key={ref.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2">
                      <div>
                        <span className="text-xs font-bold text-[#2A1525]">{ref.motherName}</span>
                        <p className="text-[10px] text-[#8A7A82] mt-0.5 font-mono">
                          {ref.sourcePHC} &rarr; {ref.targetHospital} ({ref.reason})
                        </p>
                      </div>
                      {ref.status !== 'admitted' && (
                        <button
                          onClick={() => handleAdvanceReferral(ref.id, ref.status)}
                          className="text-[10px] font-bold bg-[#C8877A] hover:bg-[#B7776A] text-white px-3 py-1.5 rounded-xl cursor-pointer"
                        >
                          {ref.status === 'initiated' && 'Confirm Dispatch'}
                          {ref.status === 'dispatched' && 'Set En Route'}
                          {ref.status === 'en_route' && 'Confirm Admission'}
                        </button>
                      )}
                    </div>
                    {ref.timelineLogs.length > 0 && (
                      <div className="bg-[#FEFAF8] border border-[#C8877A]/10 rounded-xl p-3 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#2A1525]">
                          <Clock className="w-3 h-3 text-[#C8877A]" /> Transit Timeline
                        </div>
                        {ref.timelineLogs.slice(-2).map((log, idx) => (
                          <p key={idx} className="text-[10px] text-[#8A7A82]">
                            <span className="font-mono text-[#2A1525]">{log.time}</span> — {log.text}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: High Risk & Quick Workflows */}
        <div className="space-y-6">
          <div className="bg-white border border-[#C8877A]/10 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-serif font-bold text-[#2A1525] border-b border-[#C8877A]/10 pb-2">
              High-Risk Clinical Alerts ({highRiskCount})
            </h3>
            {mothers.filter((m) => m.riskLevel === 'red').length === 0 ? (
              <p className="text-xs text-[#8A7A82]">No critical high-risk cases right now.</p>
            ) : (
              <div className="space-y-3">
                {mothers
                  .filter((m) => m.riskLevel === 'red')
                  .map((mother) => (
                    <div
                      key={mother.id}
                      className="p-3 border border-red-200 bg-red-50/40 rounded-xl space-y-2"
                    >
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-red-950">{mother.name}</span>
                        <span className="text-[9px] font-bold uppercase font-mono text-red-700 bg-red-100 px-2 py-0.5 rounded">
                          CRITICAL
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[10px] font-mono text-[#8A7A82]">
                        <div>
                          <span className="block text-[8px] uppercase">BP</span>
                          <span className="font-bold text-red-600">{mother.bp}</span>
                        </div>
                        <div>
                          <span className="block text-[8px] uppercase">Hb</span>
                          <span className="font-bold text-[#2A1525]">{mother.hbLevel} g/dL</span>
                        </div>
                        <div>
                          <span className="block text-[8px] uppercase">ANC</span>
                          <span className="font-bold text-[#2A1525]">{mother.ancVisitsCompleted}/4</span>
                        </div>
                      </div>
                      <div className="flex justify-between items-center pt-1 border-t border-red-200/60">
                        <button
                          onClick={() => setCheckupMother(mother)}
                          className="text-[10px] font-bold text-[#2A1525] hover:underline cursor-pointer"
                        >
                          Log ANC Checkup
                        </button>
                        <Link
                          href="/anc/high-risk"
                          className="text-[10px] font-bold text-red-700 hover:underline"
                        >
                          Escalate &rarr;
                        </Link>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#C8877A]/10 rounded-2xl p-5 shadow-sm space-y-2.5">
            <h3 className="text-sm font-serif font-bold text-[#2A1525] border-b border-[#C8877A]/10 pb-2">
              Clinical Workflows Desk
            </h3>
            <Link
              href="/anc/mothers"
              className="w-full flex items-center justify-between p-3 border border-[#C8877A]/10 hover:border-[#C8877A]/40 rounded-xl hover:bg-[#FEFAF8] text-xs font-bold text-[#2A1525]"
            >
              <span>ANC Registry & Milestones</span>
              <Stethoscope className="w-4 h-4 text-[#C8877A]" />
            </Link>
            <Link
              href="/anc/appointments"
              className="w-full flex items-center justify-between p-3 border border-[#C8877A]/10 hover:border-[#C8877A]/40 rounded-xl hover:bg-[#FEFAF8] text-xs font-bold text-[#2A1525]"
            >
              <span>Schedule ANC Appointment</span>
              <ArrowRight className="w-4 h-4 text-[#C8877A]" />
            </Link>
            <Link
              href="/anc/referrals"
              className="w-full flex items-center justify-between p-3 border border-red-200/60 hover:border-red-300 rounded-xl hover:bg-red-50/40 text-xs font-bold text-red-900"
            >
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-red-600" /> Escalate Emergency SOS
              </span>
              <ArrowRight className="w-4 h-4 text-red-600" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
