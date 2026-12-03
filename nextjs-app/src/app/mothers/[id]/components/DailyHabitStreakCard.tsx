'use client';

import React, { useState, useMemo } from 'react';
import {
  Flame,
  CheckCircle2,
  Circle,
  ChevronLeft,
  ChevronRight,
  Pill,
  Droplets,
  Footprints,
  Sparkles,
  Loader2,
  Calendar as CalendarIcon,
} from 'lucide-react';
import { useLiveTranslation } from '@/components/LiveTranslationContext';

export interface DailyHabitRow {
  id?: number;
  mother_id: number;
  habit_date: string;
  ifa_taken: number;
  hydration_done: number;
  walk_done: number;
  custom_habit_text: string | null;
  custom_habit_done: number;
  completed_count: number;
  streak_qualified: number;
}

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  totalFireDays: number;
  fireDates: string[];
}

interface DailyHabitStreakCardProps {
  motherId: number;
  habits: DailyHabitRow[];
  streakStats: StreakStats;
  todayStr: string;
  onHabitsUpdated: (habits: DailyHabitRow[], streakStats: StreakStats) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

export default function DailyHabitStreakCard({
  motherId,
  habits,
  streakStats,
  todayStr,
  onHabitsUpdated,
}: DailyHabitStreakCardProps) {
  const { tr } = useLiveTranslation();
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // Initialize calendar to the real current calendar month/year
  const [viewYear, setViewYear] = useState<number>(() => Number(todayStr.slice(0, 4)) || new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => (Number(todayStr.slice(5, 7)) - 1) >= 0 ? Number(todayStr.slice(5, 7)) - 1 : new Date().getMonth());

  const [saving, setSaving] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const habitMap = useMemo(() => {
    const map = new Map<string, DailyHabitRow>();
    for (const h of habits) {
      map.set(String(h.habit_date), h);
    }
    return map;
  }, [habits]);

  const currentRecord = habitMap.get(selectedDate);
  const ifaChecked = Number(currentRecord?.ifa_taken || 0) === 1;
  const hydrationChecked = Number(currentRecord?.hydration_done || 0) === 1;
  const walkChecked = Number(currentRecord?.walk_done || 0) === 1;
  const customChecked = Number(currentRecord?.custom_habit_done || 0) === 1;
  const customLabel = currentRecord?.custom_habit_text || customInput;
  const coreDoneCount = (ifaChecked ? 1 : 0) + (hydrationChecked ? 1 : 0) + (walkChecked ? 1 : 0);
  const isFireDay = coreDoneCount === 3;

  const saveHabitState = async (next: {
    ifa_taken: boolean;
    hydration_done: boolean;
    walk_done: boolean;
    custom_habit_text?: string;
    custom_habit_done?: boolean;
  }) => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/mothers/${motherId}/habits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          habit_date: selectedDate,
          today: todayStr,
          ifa_taken: next.ifa_taken,
          hydration_done: next.hydration_done,
          walk_done: next.walk_done,
          custom_habit_text: next.custom_habit_text ?? customLabel ?? '',
          custom_habit_done: next.custom_habit_done ?? customChecked,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        onHabitsUpdated(data.habits || [], data.streakStats);
        if (next.ifa_taken && next.hydration_done && next.walk_done) {
          setFeedback(`🔥 Amazing! All 3 care habits completed for ${selectedDate}.`);
        }
      }
    } catch (err) {
      console.error('Failed to save daily habit:', err);
    } finally {
      setSaving(false);
    }
  };

  const toggleCoreHabit = (key: 'ifa' | 'hydration' | 'walk') => {
    saveHabitState({
      ifa_taken: key === 'ifa' ? !ifaChecked : ifaChecked,
      hydration_done: key === 'hydration' ? !hydrationChecked : hydrationChecked,
      walk_done: key === 'walk' ? !walkChecked : walkChecked,
    });
  };

  const handleSaveCustomHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customInput.trim()) return;
    saveHabitState({
      ifa_taken: ifaChecked,
      hydration_done: hydrationChecked,
      walk_done: walkChecked,
      custom_habit_text: customInput.trim(),
      custom_habit_done: true,
    });
    setCustomInput('');
  };

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToToday = () => {
    setViewYear(Number(todayStr.slice(0, 4)));
    setViewMonth(Number(todayStr.slice(5, 7)) - 1);
    setSelectedDate(todayStr);
  };

  // Build calendar grid cells for viewYear / viewMonth
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const monthPrefix = `${viewYear}-${pad2(viewMonth + 1)}`;

  const monthFireCount = useMemo(() => {
    let cnt = 0;
    for (const [dateStr, row] of Array.from(habitMap.entries())) {
      if (dateStr.startsWith(monthPrefix) && Number(row.streak_qualified) === 1) {
        cnt += 1;
      }
    }
    return cnt;
  }, [habitMap, monthPrefix]);

  return (
    <section
      id="daily-care"
      className="bg-white/95 rounded-3xl border border-[#C8877A]/20 shadow-sm overflow-hidden"
    >
      {/* Header strip */}
      <div className="bg-gradient-to-r from-[#FDF2F0] via-[#FAF0F5] to-[#FEFAF8] px-6 py-5 border-b border-[#C8877A]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9E5D52]">
            <Flame className="w-4 h-4 text-orange-500" />
            <span>{tr('Daily Self-Care & Habit Streak')}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#2A1525] mt-1">
            {tr('Small Daily Acts of Care Build a Strong Journey')}
          </h2>
        </div>

        {/* Live streak summary pills */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-white border border-orange-200 rounded-2xl px-3.5 py-2 flex items-center gap-2 shadow-sm">
            <span className="text-lg leading-none" aria-hidden="true">🔥</span>
            <div>
              <p className="text-[10px] font-mono uppercase text-[#8A7A82]">{tr('Current Streak')}</p>
              <p className="text-sm font-bold text-[#2A1525]">
                {streakStats.currentStreak} {tr(streakStats.currentStreak === 1 ? 'Day' : 'Days')}
              </p>
            </div>
          </div>
          <div className="bg-white border border-[#C8877A]/20 rounded-2xl px-3.5 py-2">
            <p className="text-[10px] font-mono uppercase text-[#8A7A82]">{tr('Best Streak')}</p>
            <p className="text-sm font-bold text-[#2A1525]">
              {streakStats.longestStreak} {tr('Days')}
            </p>
          </div>
          <div className="bg-white border border-[#C8877A]/20 rounded-2xl px-3.5 py-2">
            <p className="text-[10px] font-mono uppercase text-[#8A7A82]">{tr('Total Fire Days')}</p>
            <p className="text-sm font-bold text-[#2A1525]">{streakStats.totalFireDays}</p>
          </div>
        </div>
      </div>

      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Daily Checklist for Selected Date */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#2A1525]">
                {tr('Care Checklist for')}{' '}
                <span className="text-[#9E5D52]">
                  {selectedDate === todayStr ? tr('Today') : selectedDate}
                </span>
              </h3>
              <p className="text-xs text-[#8A7A82]">
                {tr('Check all 3 core habits to earn your fire mark on the calendar.')}
              </p>
            </div>
            {saving && <Loader2 className="w-4 h-4 text-[#C8877A] animate-spin" />}
          </div>

          {/* Progress indicator */}
          <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-[#2A1525]">
                {isFireDay
                  ? tr('All 3 core habits complete!')
                  : `${coreDoneCount}/3 ${tr('core care tasks completed')}`}
              </span>
              <span className="font-mono font-bold text-[#9E5D52]">
                {Math.round((coreDoneCount / 3) * 100)}%
              </span>
            </div>
            <div className="h-2 bg-[#F5E8E6] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isFireDay
                    ? 'bg-gradient-to-r from-orange-500 to-rose-500'
                    : 'bg-[#C8877A]'
                }`}
                style={{ width: `${(coreDoneCount / 3) * 100}%` }}
              />
            </div>
          </div>

          {/* 3 Core Tasks */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => toggleCoreHabit('ifa')}
              className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                ifaChecked
                  ? 'bg-emerald-50/70 border-emerald-200 text-[#2A1525]'
                  : 'bg-[#FEFAF8] hover:bg-[#FDF2F0]/60 border-[#C8877A]/20 text-[#2A1525]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                {ifaChecked ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                ) : (
                  <Circle className="w-5 h-5 text-[#C8877A] shrink-0" />
                )}
                <div>
                  <p className={`text-sm font-semibold ${ifaChecked ? 'line-through text-emerald-900/75' : ''}`}>
                    {tr('Take Iron & Folic Acid (IFA) Tablet')}
                  </p>
                  <p className="text-[11px] text-[#8A7A82]">
                    {tr('Best taken after a meal with vitamin-C water; keep 1h apart from tea/milk.')}
                  </p>
                </div>
              </div>
              <Pill className={`w-4 h-4 shrink-0 ${ifaChecked ? 'text-emerald-600' : 'text-[#C8877A]'}`} />
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => toggleCoreHabit('hydration')}
              className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                hydrationChecked
                  ? 'bg-emerald-50/70 border-emerald-200 text-[#2A1525]'
                  : 'bg-[#FEFAF8] hover:bg-[#FDF2F0]/60 border-[#C8877A]/20 text-[#2A1525]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                {hydrationChecked ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                ) : (
                  <Circle className="w-5 h-5 text-[#C8877A] shrink-0" />
                )}
                <div>
                  <p className={`text-sm font-semibold ${hydrationChecked ? 'line-through text-emerald-900/75' : ''}`}>
                    {tr('Stay Well Hydrated (8–10 Glasses Goal)')}
                  </p>
                  <p className="text-[11px] text-[#8A7A82]">
                    {tr('Clean water, lemon water, coconut water, or buttermilk through the day.')}
                  </p>
                </div>
              </div>
              <Droplets className={`w-4 h-4 shrink-0 ${hydrationChecked ? 'text-emerald-600' : 'text-[#C8877A]'}`} />
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => toggleCoreHabit('walk')}
              className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                walkChecked
                  ? 'bg-emerald-50/70 border-emerald-200 text-[#2A1525]'
                  : 'bg-[#FEFAF8] hover:bg-[#FDF2F0]/60 border-[#C8877A]/20 text-[#2A1525]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                {walkChecked ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                ) : (
                  <Circle className="w-5 h-5 text-[#C8877A] shrink-0" />
                )}
                <div>
                  <p className={`text-sm font-semibold ${walkChecked ? 'line-through text-emerald-900/75' : ''}`}>
                    {tr('Gentle 20–30 Minute Walk')}
                  </p>
                  <p className="text-[11px] text-[#8A7A82]">
                    {tr('Light comfortable pace to improve circulation, digestion, and restful sleep.')}
                  </p>
                </div>
              </div>
              <Footprints className={`w-4 h-4 shrink-0 ${walkChecked ? 'text-emerald-600' : 'text-[#C8877A]'}`} />
            </button>
          </div>

          {/* Optional Custom Habit */}
          <div className="bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#8A7A82]">
              <Sparkles className="w-3.5 h-3.5 text-[#C8877A]" />
              <span>{tr('Optional Personal Wellness Note / Extra Habit')}</span>
            </div>
            {currentRecord?.custom_habit_text ? (
              <button
                type="button"
                onClick={() =>
                  saveHabitState({
                    ifa_taken: ifaChecked,
                    hydration_done: hydrationChecked,
                    walk_done: walkChecked,
                    custom_habit_text: currentRecord.custom_habit_text || '',
                    custom_habit_done: !customChecked,
                  })
                }
                className="w-full flex items-center gap-2 text-xs text-[#2A1525] bg-white px-3 py-2 rounded-xl border border-[#C8877A]/20 cursor-pointer"
              >
                {customChecked ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-[#C8877A] shrink-0" />
                )}
                <span className={customChecked ? 'line-through text-[#8A7A82]' : 'font-medium'}>
                  {currentRecord.custom_habit_text}
                </span>
              </button>
            ) : (
              <form onSubmit={handleSaveCustomHabit} className="flex gap-2">
                <input
                  type="text"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  placeholder={tr('e.g., 10 min deep breathing or afternoon nap...')}
                  className="flex-1 text-xs bg-white border border-[#C8877A]/20 rounded-xl px-3 py-2 text-[#2A1525] outline-none focus:border-[#C8877A]"
                />
                <button
                  type="submit"
                  disabled={!customInput.trim() || saving}
                  className="text-xs font-semibold bg-[#2A1525] hover:bg-[#3A1D33] text-white px-3.5 py-2 rounded-xl disabled:opacity-40 cursor-pointer"
                >
                  {tr('Save')}
                </button>
              </form>
            )}
          </div>

          {feedback && (
            <div className="text-xs font-medium bg-orange-50 border border-orange-200 text-orange-900 rounded-xl px-3.5 py-2.5">
              {tr(feedback)}
            </div>
          )}
        </div>

        {/* Right: Persistent Multi-Month Calendar */}
        <div className="lg:col-span-6 bg-[#FEFAF8] border border-[#C8877A]/15 rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            {/* Month Controls */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-[#C8877A]" />
                <h3 className="font-serif text-lg font-semibold text-[#2A1525]">
                  {tr(MONTH_NAMES[viewMonth])} {viewYear}
                </h3>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={jumpToToday}
                  className="text-[11px] font-semibold text-[#9E5D52] bg-white hover:bg-[#F5E8E6] border border-[#C8877A]/25 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                >
                  {tr('Today')}
                </button>
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="Previous month"
                  className="p-1.5 rounded-lg bg-white hover:bg-[#F5E8E6] border border-[#C8877A]/20 text-[#2A1525] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="Next month"
                  className="p-1.5 rounded-lg bg-white hover:bg-[#F5E8E6] border border-[#C8877A]/20 text-[#2A1525] cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="text-[10px] font-mono font-bold uppercase text-[#8A7A82] py-1">
                  {wd}
                </div>
              ))}

              {/* Blank padding before day 1 */}
              {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
                <div key={`blank-${idx}`} className="h-11" />
              ))}

              {/* Month Day Cells */}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const dateStr = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(dayNum)}`;
                const row = habitMap.get(dateStr);
                const fire = Number(row?.streak_qualified || 0) === 1;
                const partial = !fire && Number(row?.completed_count || 0) > 0;
                const isToday = dateStr === todayStr;
                const isSelected = dateStr === selectedDate;
                const isFuture = dateStr > todayStr;

                return (
                  <button
                    key={dateStr}
                    type="button"
                    disabled={isFuture}
                    onClick={() => setSelectedDate(dateStr)}
                    title={
                      fire
                        ? `${dateStr}: All 3 care tasks complete 🔥`
                        : partial
                        ? `${dateStr}: ${row?.completed_count}/3 tasks complete`
                        : dateStr
                    }
                    className={`h-11 rounded-xl border flex flex-col items-center justify-center relative transition-all text-xs ${
                      isFuture
                        ? 'opacity-35 bg-white/40 border-transparent cursor-not-allowed text-[#8A7A82]'
                        : isSelected
                        ? 'border-[#2A1525] ring-2 ring-[#C8877A]/40 bg-white font-bold text-[#2A1525] cursor-pointer'
                        : fire
                        ? 'bg-gradient-to-br from-orange-50 to-amber-50 border-orange-200 text-[#2A1525] font-semibold cursor-pointer hover:border-orange-300'
                        : partial
                        ? 'bg-rose-50/70 border-[#C8877A]/30 text-[#2A1525] cursor-pointer'
                        : 'bg-white border-[#C8877A]/10 text-[#2A1525] hover:border-[#C8877A]/35 cursor-pointer'
                    }`}
                  >
                    <span className={`leading-none text-[11px] ${isToday ? 'underline decoration-[#C8877A] decoration-2' : ''}`}>
                      {dayNum}
                    </span>
                    {fire ? (
                      <span className="text-[11px] leading-none mt-0.5" aria-label="Completed streak">
                        🔥
                      </span>
                    ) : partial ? (
                      <span className="text-[9px] font-mono text-[#9E5D52] leading-none mt-0.5">
                        {row?.completed_count}/3
                      </span>
                    ) : isToday ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C8877A] mt-1" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Legend & Month Total */}
          <div className="pt-3 border-t border-[#C8877A]/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8A7A82]">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span>🔥</span> {tr('All 3 tasks done')}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="px-1 py-0.5 rounded bg-rose-50 border border-[#C8877A]/30 text-[9px] font-mono text-[#9E5D52]">
                  1/3
                </span>{' '}
                {tr('Partial day')}
              </span>
            </div>
            <span className="font-mono font-semibold text-[#2A1525]">
              {monthFireCount} 🔥 {tr('days')}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
