'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Calendar,
  Check,
  Send,
  ChevronDown,
  ChevronUp,
  ClipboardCheck
} from 'lucide-react';
import { useAncData, RealAncMother } from '../components/AncDataContext';
import { useLanguage } from '../components/LanguageContext';
import AncCheckupModal from '../components/AncCheckupModal';

export default function AncMothers() {
  const { mothers, ashaWorkers, checkups, assignAsha, sendMotherReminder, loading } = useAncData();
  const { t } = useLanguage();

  const [searchTerm, setSearchTerm] = useState('');
  const [riskFilter, setRiskFilter] = useState<'all' | 'red' | 'yellow' | 'green'>('all');
  const [trimesterFilter, setTrimesterFilter] = useState<'all' | '1' | '2' | '3'>('all');
  const [visitStatusFilter, setVisitStatusFilter] = useState<'all' | 'overdue' | 'due_soon' | 'on_track'>('all');
  const [expandedMotherId, setExpandedMotherId] = useState<string | null>(null);
  const [checkupMother, setCheckupMother] = useState<RealAncMother | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  const filteredMothers = mothers.filter((mother) => {
    const matchesSearch =
      mother.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      mother.village.toLowerCase().includes(searchTerm.toLowerCase()) ||
      mother.assignedAshaName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      mother.assignedDoctor.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesRisk = riskFilter === 'all' || mother.riskLevel === riskFilter;
    const trim = mother.week <= 13 ? '1' : mother.week <= 26 ? '2' : '3';
    const matchesTrim = trimesterFilter === 'all' || trim === trimesterFilter;
    const matchesVisit = visitStatusFilter === 'all' || mother.visitStatus === visitStatusFilter;

    return matchesSearch && matchesRisk && matchesTrim && matchesVisit;
  });

  const handleSendReminder = async (mother: RealAncMother) => {
    await sendMotherReminder(
      mother,
      `ANC Visit Reminder for ${mother.name}: Next ANC due ${mother.nextVisitDate || 'soon'} (Completed ${mother.ancVisitsCompleted}/4).`
    );
    setNotification(`Reminder logged & dispatched for ${mother.name}`);
    setTimeout(() => setNotification(null), 4000);
  };

  return (
    <div className="space-y-6">
      {checkupMother && (
        <AncCheckupModal
          mother={checkupMother}
          onClose={() => setCheckupMother(null)}
          onSuccess={() => {
            setNotification(`ANC Checkup saved & synced for ${checkupMother.name}`);
            setTimeout(() => setNotification(null), 4000);
          }}
        />
      )}

      <div>
        <h2 className="text-2xl font-serif font-bold text-[#2A1525] tracking-tight">
          {t('mothers')} & ANC Lifecycle Tracker
        </h2>
        <p className="text-xs text-[#8A7A82] font-mono">
          Every mother registered in ASHA Dashboard syncs live here. Log structured ANC checkups and monitor 4-visit milestones.
        </p>
      </div>

      {notification && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#1C0B18] border border-[#C8877A]/30 text-[#FEFAF8] px-4 py-3 rounded-xl shadow-xl flex items-center gap-2.5 text-xs font-bold">
          <Check className="w-4 h-4 text-green-400" />
          <span>{notification}</span>
        </div>
      )}

      {/* Search and Multi-Filter Toolbar */}
      <div className="flex flex-col lg:flex-row gap-3 items-center justify-between bg-white border border-[#C8877A]/10 p-4 rounded-2xl shadow-sm">
        <div className="relative w-full lg:max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A7A82]" />
          <input
            type="text"
            placeholder={t('searchMothers')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#FEFAF8] border border-[#C8877A]/15 text-[#2A1525] pl-10 pr-4 py-2 rounded-xl text-xs outline-none focus:border-[#C8877A]"
          />
        </div>

        <div className="flex flex-wrap gap-2 items-center w-full lg:w-auto">
          {(['all', 'green', 'yellow', 'red'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRiskFilter(r)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase font-mono border cursor-pointer ${
                riskFilter === r
                  ? r === 'red'
                    ? 'bg-red-500 text-white border-red-500'
                    : r === 'yellow'
                    ? 'bg-[#B8906A] text-white border-[#B8906A]'
                    : r === 'green'
                    ? 'bg-green-600 text-white border-green-600'
                    : 'bg-[#2A1525] text-white border-[#2A1525]'
                  : 'bg-white border-[#C8877A]/15 text-[#8A7A82]'
              }`}
            >
              {r === 'all' ? t('all') : r}
            </button>
          ))}

          <select
            value={trimesterFilter}
            onChange={(e) => setTrimesterFilter(e.target.value as 'all' | '1' | '2' | '3')}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-[#C8877A]/20 bg-[#FEFAF8]"
          >
            <option value="all">All Trimesters</option>
            <option value="1">Trimester 1 (&le;13w)</option>
            <option value="2">Trimester 2 (14-26w)</option>
            <option value="3">Trimester 3 (27+w)</option>
          </select>

          <select
            value={visitStatusFilter}
            onChange={(e) =>
              setVisitStatusFilter(e.target.value as 'all' | 'overdue' | 'due_soon' | 'on_track')
            }
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-[#C8877A]/20 bg-[#FEFAF8]"
          >
            <option value="all">All Visit Statuses</option>
            <option value="overdue">Overdue ANC</option>
            <option value="due_soon">Due Within 7 Days</option>
            <option value="on_track">On Track</option>
          </select>
        </div>
      </div>

      {/* Registry Table */}
      <div className="bg-white border border-[#C8877A]/10 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FEFAF8] border-b border-[#C8877A]/10 text-[10px] font-bold text-[#8A7A82] uppercase tracking-wider">
                <th className="px-4 py-3 w-8"></th>
                <th className="px-4 py-3">Mother & LMP/EDD</th>
                <th className="px-4 py-3">GA Stage</th>
                <th className="px-4 py-3">Completed ANC</th>
                <th className="px-4 py-3">Triage Risk</th>
                <th className="px-4 py-3">ASHA & Doctor</th>
                <th className="px-4 py-3">Next ANC Visit</th>
                <th className="px-4 py-3 text-right">Checkup / Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#C8877A]/10 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-[#8A7A82]">
                    Loading live ANC mothers registry from MySQL...
                  </td>
                </tr>
              ) : filteredMothers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-[#8A7A82]">
                    No mothers match your filters.
                  </td>
                </tr>
              ) : (
                filteredMothers.map((mother) => {
                  const isExpanded = expandedMotherId === mother.id;
                  const mCheckups = checkups.filter((c) => Number(c.mother_id) === Number(mother.id));

                  return (
                    <React.Fragment key={mother.id}>
                      <tr
                        className="hover:bg-[#FEFAF8]/60 transition-colors cursor-pointer"
                        onClick={() => setExpandedMotherId(isExpanded ? null : mother.id)}
                      >
                        <td className="px-4 py-4">
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-[#8A7A82]" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[#8A7A82]" />
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <span className="font-bold text-[#2A1525] block">{mother.name}</span>
                          <span className="text-[10px] text-[#8A7A82]">
                            Age {mother.age} • {mother.village || 'Area N/A'} • EDD: {mother.edd || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-4 font-mono font-bold text-[#2A1525]">
                          Wk {mother.week}
                          <span className="block text-[9px] font-normal text-[#8A7A82]">
                            Trimester {Math.max(1, Math.min(3, Math.floor((mother.week - 1) / 13) + 1))}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="font-mono font-bold text-[#2A1525]">
                            {mother.ancVisitsCompleted} / 4
                          </span>
                          <span className="block text-[9px] text-[#8A7A82]">
                            TT: {mother.ttDoses} • IFA: {mother.ifaTabletsGiven}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-bold font-mono border uppercase ${
                              mother.riskLevel === 'red'
                                ? 'bg-red-500/10 text-red-600 border-red-500/20'
                                : mother.riskLevel === 'yellow'
                                ? 'bg-[#B8906A]/10 text-[#B8906A] border-[#B8906A]/20'
                                : 'bg-green-500/10 text-green-600 border-green-500/20'
                            }`}
                          >
                            {mother.riskLevel}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-[11px]" onClick={(e) => e.stopPropagation()}>
                          <select
                            value={mother.assignedAshaId}
                            onChange={(e) => assignAsha(mother.id, e.target.value)}
                            className="bg-[#FEFAF8] border border-[#C8877A]/20 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#2A1525]"
                          >
                            <option value="">{mother.assignedAshaName || 'Assign ASHA'}</option>
                            {ashaWorkers.map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.name} ({w.village || w.region})
                              </option>
                            ))}
                          </select>
                          <span className="block text-[10px] text-[#8A7A82] mt-0.5">
                            Dr: {mother.assignedDoctor || 'Unassigned'}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="block font-mono text-[11px]">{mother.nextVisitDate || '—'}</span>
                          <span
                            className={`text-[9px] font-bold uppercase ${
                              mother.visitStatus === 'overdue'
                                ? 'text-red-600'
                                : mother.visitStatus === 'due_soon'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {mother.visitStatus.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-right space-x-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => setCheckupMother(mother)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2A1525] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5 text-[#D8A48F]" /> Log Checkup
                          </button>
                          <button
                            onClick={() => handleSendReminder(mother)}
                            title="Send ANC Reminder"
                            className="p-1.5 rounded-lg border border-[#C8877A]/25 text-[#C8877A] hover:bg-[#F5E8E6] cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-[#FEFAF8]">
                          <td colSpan={8} className="px-6 py-4 space-y-3 border-t border-[#C8877A]/10">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                              <div className="bg-white p-3 rounded-xl border border-[#C8877A]/10">
                                <span className="text-[10px] text-[#8A7A82] block">BP & Hemoglobin</span>
                                <span className="font-mono font-bold">
                                  {mother.bp} • Hb {mother.hbLevel} g/dL
                                </span>
                              </div>
                              <div className="bg-white p-3 rounded-xl border border-[#C8877A]/10">
                                <span className="text-[10px] text-[#8A7A82] block">Screenings (HIV / VDRL / HBsAg)</span>
                                <span className="font-semibold">
                                  {mother.hivStatus} / {mother.vdrlStatus} / {mother.hbsagStatus}
                                </span>
                              </div>
                              <div className="bg-white p-3 rounded-xl border border-[#C8877A]/10">
                                <span className="text-[10px] text-[#8A7A82] block">MCP Card & Gravida/Parity</span>
                                <span className="font-mono font-bold">
                                  {mother.mcpCardNumber} • G{mother.gravida}P{mother.parity}
                                </span>
                              </div>
                              <div className="bg-white p-3 rounded-xl border border-[#C8877A]/10">
                                <span className="text-[10px] text-[#8A7A82] block">Address & Facility</span>
                                <span className="truncate block">
                                  {mother.address || mother.village} ({mother.nearestHospital || 'PHC'})
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
                              <span className="text-[#2A1525]/80">
                                <strong>Checkups Recorded ({mCheckups.length}):</strong>{' '}
                                {mCheckups.length > 0
                                  ? mCheckups.map((c) => `${c.visit_stage} (${c.checkup_date})`).join(' • ')
                                  : 'No ANC checkups recorded yet'}
                              </span>
                              <Link
                                href={`/anc/appointments?motherId=${mother.id}`}
                                className="inline-flex items-center gap-1 text-xs font-bold text-[#C8877A] hover:underline"
                              >
                                <Calendar className="w-3.5 h-3.5" /> Schedule Next Appointment
                              </Link>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
