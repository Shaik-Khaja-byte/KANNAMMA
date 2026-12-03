'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Users,
  AlertTriangle,
  Calendar,
  PhoneCall,
  ClipboardList,
  MapPin,
  ChevronRight,
  CheckCircle2,
  Plus,
  Loader2
} from 'lucide-react';
import { useLanguage } from '../components/LanguageContext';
import { useOffline } from '../components/OfflineContext';
import MotherMapView from '../components/MotherMapView';

interface DashboardKpis {
  totalMothers: number;
  highRiskCount: number;
  moderateRiskCount: number;
  missedAncCount: number;
  activeEmergenciesCount: number;
  pendingFollowupsCount: number;
  todaysVisitsCount: number;
}

interface DbTask {
  id: number;
  mother_id: number | null;
  mother_name: string | null;
  village: string | null;
  task_type: string;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  status: 'pending' | 'completed';
  due_date: string | null;
}

export default function AshaDashboardPage() {
  const { t } = useLanguage();
  const { offlineMothers, loadingMothers, mothersError } = useOffline();

  const [kpis, setKpis] = useState<DashboardKpis | null>(null);
  const [tasks, setTasks] = useState<DbTask[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [addingTask, setAddingTask] = useState(false);

  const loadDashboardData = useCallback(async () => {
    try {
      const [dashRes, tasksRes] = await Promise.all([
        fetch('/api/asha/dashboard', { cache: 'no-store' }),
        fetch('/api/asha/tasks', { cache: 'no-store' }),
      ]);
      if (dashRes.ok) {
        const dashJson = await dashRes.json();
        setKpis(dashJson.kpis);
      }
      if (tasksRes.ok) {
        const tasksJson = await tasksRes.json();
        setTasks(tasksJson);
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoadingTasks(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData, offlineMothers.length]);

  const toggleTask = async (task: DbTask) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    setTasks((prev) => prev.map((tk) => (tk.id === task.id ? { ...tk, status: nextStatus } : tk)));
    try {
      await fetch('/api/asha/tasks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: task.id, status: nextStatus }),
      });
      loadDashboardData();
    } catch (err) {
      console.error('Failed to toggle task:', err);
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    setAddingTask(true);
    try {
      const res = await fetch('/api/asha/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTaskTitle.trim(),
          priority: 'medium',
          task_type: 'followup',
        }),
      });
      if (res.ok) {
        setNewTaskTitle('');
        await loadDashboardData();
      }
    } finally {
      setAddingTask(false);
    }
  };

  // Clinical Priority Queue (sorted by riskLevel, missed ANC/meds, Hb/BP — no fake ring telemetry)
  const criticalMothers = useMemo(
    () =>
      offlineMothers
        .filter((m) => m.riskLevel === 'red')
        .sort((a, b) => b.riskScore - a.riskScore),
    [offlineMothers]
  );

  const moderateMothers = useMemo(
    () =>
      offlineMothers
        .filter(
          (m) =>
            m.riskLevel === 'yellow' ||
            (m.riskLevel === 'green' && (m.missedCheckins > 0 || m.missedMedsCount > 0))
        )
        .sort((a, b) => b.riskScore - a.riskScore),
    [offlineMothers]
  );

  const pendingTasksCount = tasks.filter((tk) => tk.status === 'pending').length;
  const completedTasksCount = tasks.filter((tk) => tk.status === 'completed').length;
  const taskProgress = tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 0;

  // Compute live KPIs directly from offlineMothers + DB aggregates
  const totalMothers = offlineMothers.length;
  const highRiskCount = criticalMothers.length;
  const missedAncCount = kpis?.missedAncCount ?? offlineMothers.filter((m) => m.missedCheckins > 0).length;
  const activeEmergenciesCount = kpis?.activeEmergenciesCount ?? 0;
  const todaysVisitsCount = kpis?.todaysVisitsCount ?? 0;

  return (
    <div className="space-y-6">
      {mothersError && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-2xl text-xs">
          Database sync error: {mothersError}
        </div>
      )}

      {/* ── KPI STAT CARDS ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 lg:gap-4">
        {[
          {
            label: t('totalMothers'),
            val: loadingMothers ? '—' : totalMothers,
            sub: 'Registered in DB',
            icon: Users,
            color: 'text-[#2A1525]',
            bg: 'bg-white border-[#C8877A]/15',
            subColor: 'text-emerald-600',
          },
          {
            label: t('highRisk'),
            val: loadingMothers ? '—' : highRiskCount,
            sub: 'Immediate Protocol',
            icon: AlertTriangle,
            color: 'text-red-500',
            bg: 'bg-white border-red-500/20',
            subColor: 'text-red-500',
          },
          {
            label: t('missedANC'),
            val: loadingMothers ? '—' : missedAncCount,
            sub: 'Requires Scheduling',
            icon: Calendar,
            color: 'text-amber-600',
            bg: 'bg-white border-amber-500/20',
            subColor: 'text-amber-600',
          },
          {
            label: t('emergencies'),
            val: activeEmergenciesCount,
            sub: activeEmergenciesCount > 0 ? 'ACTIVE REFERRAL' : 'All Clear',
            icon: PhoneCall,
            color: 'text-red-600',
            bg: activeEmergenciesCount > 0 ? 'bg-red-50/70 border-red-500/30' : 'bg-white border-[#C8877A]/15',
            subColor: activeEmergenciesCount > 0 ? 'text-red-600' : 'text-emerald-600',
          },
          {
            label: t('pendingFollowups'),
            val: pendingTasksCount,
            sub: 'In-Field Tasks',
            icon: ClipboardList,
            color: 'text-[#2A1525]',
            bg: 'bg-white border-[#C8877A]/15',
            subColor: 'text-[#8A7A82]',
          },
          {
            label: t('todayVisits'),
            val: todaysVisitsCount,
            sub: 'Scheduled Today',
            icon: MapPin,
            color: 'text-emerald-600',
            bg: 'bg-white border-emerald-500/20',
            subColor: 'text-emerald-600',
          },
        ].map((card, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04 }}
            className={`${card.bg} border rounded-2xl p-4 shadow-[0_8px_30px_rgba(42,21,37,0.03)] flex flex-col justify-between hover:shadow-md transition-all`}
          >
            <div className="flex justify-between items-start mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A7A82]">{card.label}</span>
              <div className="p-1.5 rounded-lg bg-[#F5E8E6]/60 text-[#C8877A]">
                <card.icon className="w-3.5 h-3.5" />
              </div>
            </div>
            <div>
              <p className={`text-2xl font-serif font-bold ${card.color}`}>{card.val}</p>
              <p className={`text-[10px] font-medium mt-0.5 ${card.subColor}`}>{card.sub}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ── MAIN WORKSPACE SPLIT ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (7 cols): Clinical Priority Queue */}
        <div className="lg:col-span-7 bg-white border border-[#C8877A]/15 rounded-3xl p-5 lg:p-6 shadow-[0_12px_40px_rgba(42,21,37,0.04)]">
          <div className="flex justify-between items-center mb-5">
            <div>
              <h3 className="font-serif text-lg lg:text-xl font-bold text-[#2A1525]">
                {t('priorityQueue')}
              </h3>
              <p className="text-xs text-[#8A7A82]">
                Prioritized by clinical risk score, vitals, and missed ANC follow-ups
              </p>
            </div>
            <Link
              href="/asha/mothers"
              className="text-[11px] font-mono bg-[#F5E8E6] text-[#C8877A] px-2.5 py-1 rounded-full font-semibold hover:bg-[#C8877A] hover:text-white transition-all"
            >
              View All ({totalMothers})
            </Link>
          </div>

          {loadingMothers ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#8A7A82]">
              <Loader2 className="w-4 h-4 animate-spin text-[#C8877A]" />
              <span>Loading mothers from database...</span>
            </div>
          ) : offlineMothers.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-[#8A7A82] mb-3">No mothers registered yet.</p>
              <Link
                href="/asha/add-mother"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C8877A] text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Register First Mother
              </Link>
            </div>
          ) : (
            <div className="space-y-5">
              {/* High Risk Group */}
              <div>
                <div className="flex items-center gap-2 mb-2.5 text-xs font-bold text-red-500 uppercase tracking-wider">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                  <span>{t('immediateAttention')} ({criticalMothers.length})</span>
                </div>
                {criticalMothers.length === 0 ? (
                  <p className="text-xs text-[#8A7A82] bg-[#FEFAF8] rounded-xl p-3 border border-[#C8877A]/10">
                    No high-risk red alerts right now.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {criticalMothers.map((mother) => (
                      <Link
                        key={mother.id}
                        href={`/asha/mothers?select=${mother.id}`}
                        className="group bg-red-50/40 hover:bg-red-50 border border-red-500/20 rounded-2xl p-4 flex items-center justify-between transition-all cursor-pointer block"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center font-bold text-sm shrink-0">
                            {mother.name.charAt(0)}
                          </div>
                          <div>
                            <h4 className="font-semibold text-sm text-[#2A1525] group-hover:text-red-600 transition-colors">
                              {mother.name}
                            </h4>
                            <p className="text-[11px] text-[#8A7A82]">
                              Week {mother.week} • {mother.village || 'Area N/A'} • ANC {mother.ancVisitsCompleted ?? 0}/4 • Risk Score {mother.riskScore}%
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right hidden sm:block">
                            <span className="text-[11px] font-mono font-bold text-red-600 block">
                              BP: {mother.bp || '120/80'}
                            </span>
                            <span className="text-[10px] text-[#8A7A82]">
                              {mother.assignedDoctor ? `Dr: ${mother.assignedDoctor}` : `Hb: ${mother.hbLevel} g/dL`}
                            </span>
                          </div>
                          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-red-100 text-red-700 border border-red-200">
                            High Risk
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#8A7A82] group-hover:translate-x-1 transition-transform" />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Moderate Risk / Follow-up Group */}
              <div>
                <div className="flex items-center gap-2 mb-2.5 text-xs font-bold text-amber-600 uppercase tracking-wider">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <span>{t('reviewToday')} ({moderateMothers.length})</span>
                </div>
                {moderateMothers.length === 0 ? (
                  <p className="text-xs text-[#8A7A82] bg-[#FEFAF8] rounded-xl p-3 border border-[#C8877A]/10">
                    No moderate-risk or missed-ANC follow-ups pending.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {moderateMothers.map((mother) => (
                      <Link
                        key={mother.id}
                        href={`/asha/mothers?select=${mother.id}`}
                        className="group bg-[#FEFAF8] hover:bg-[#F5E8E6]/40 border border-[#C8877A]/15 rounded-2xl p-4 flex items-center justify-between transition-all cursor-pointer block"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-sm shrink-0">
                            {mother.name.charAt(0)}
                          </div>
                          <div>
                            <h4 className="font-semibold text-sm text-[#2A1525]">{mother.name}</h4>
                            <p className="text-[11px] text-[#8A7A82]">
                              Week {mother.week} • {mother.village || 'Area N/A'} • ANC {mother.ancVisitsCompleted ?? 0}/4 • Next ANC: {mother.nextANC || 'Unscheduled'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right hidden sm:block">
                            <span className="text-[11px] font-mono font-semibold text-amber-700 block">
                              Hb: {mother.hbLevel} g/dL
                            </span>
                            <span className="text-[10px] text-[#8A7A82]">
                              BP: {mother.bp || '120/80'}
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                            Review
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#8A7A82] group-hover:translate-x-1 transition-transform" />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (5 cols): Live Google Map & DB Daily Tasks */}
        <div className="lg:col-span-5 space-y-6">
          {/* Live Interactive Google Map */}
          <div className="bg-[#2A1525] text-white rounded-3xl p-5 lg:p-6 shadow-[0_12px_40px_rgba(42,21,37,0.12)] relative overflow-hidden">
            <div className="flex justify-between items-center mb-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-white flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#D8A48F]" />
                  <span>{t('villageClusters')}</span>
                </h3>
                <p className="text-[11px] text-[#D8A48F]">
                  Live OpenStreetMap view of registered mothers in your sector
                </p>
              </div>
            </div>

            <MotherMapView mothers={offlineMothers} height="300px" />
          </div>

          {/* Daily Tasks Checklist (Database-backed) */}
          <div className="bg-white border border-[#C8877A]/15 rounded-3xl p-5 lg:p-6 shadow-[0_12px_40px_rgba(42,21,37,0.04)]">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-serif text-lg font-bold text-[#2A1525]">{t('dailyTasks')}</h3>
              <span className="text-xs font-mono font-bold text-[#C8877A]">{taskProgress}% Done</span>
            </div>

            <div className="w-full h-1.5 bg-[#F5E8E6] rounded-full overflow-hidden mb-4">
              <div
                className="bg-[#C8877A] h-full transition-all duration-300"
                style={{ width: `${taskProgress}%` }}
              />
            </div>

            {/* Add Task Quick Form */}
            <form onSubmit={handleAddTask} className="flex gap-2 mb-4">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add field follow-up task..."
                className="flex-1 px-3 py-2 text-xs rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8] focus:outline-none focus:border-[#C8877A]"
              />
              <button
                type="submit"
                disabled={addingTask || !newTaskTitle.trim()}
                className="px-3 py-2 rounded-xl bg-[#2A1525] text-white text-xs font-semibold hover:bg-[#3e2036] disabled:opacity-50 cursor-pointer flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </form>

            {loadingTasks ? (
              <p className="text-xs text-[#8A7A82] py-4 text-center">Loading tasks...</p>
            ) : tasks.length === 0 ? (
              <p className="text-xs text-[#8A7A82] py-4 text-center">No tasks scheduled yet.</p>
            ) : (
              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {tasks.map((task) => {
                  const completed = task.status === 'completed';
                  return (
                    <div
                      key={task.id}
                      onClick={() => toggleTask(task)}
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${
                        completed
                          ? 'bg-emerald-50/40 border-emerald-200/60 opacity-65'
                          : 'bg-[#FEFAF8] border-[#C8877A]/15 hover:bg-[#F5E8E6]/30'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                          completed ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-[#C8877A]'
                        }`}
                      >
                        {completed && <CheckCircle2 className="w-3.5 h-3.5" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4
                          className={`text-xs font-semibold truncate ${
                            completed ? 'line-through text-[#8A7A82]' : 'text-[#2A1525]'
                          }`}
                        >
                          {task.title}
                        </h4>
                        {task.description && (
                          <p className="text-[10px] text-[#8A7A82] truncate">{task.description}</p>
                        )}
                      </div>
                      {task.priority === 'high' && !completed && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 bg-red-100 text-red-600 rounded">
                          HIGH
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
