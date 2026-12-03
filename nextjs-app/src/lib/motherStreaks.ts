export interface HabitStreakRow {
  habit_date: string;
  streak_qualified: number | boolean;
  completed_count?: number;
}

export interface HabitStreakStats {
  currentStreak: number;
  longestStreak: number;
  totalFireDays: number;
  fireDates: string[];
}

export function getLocalDateIST(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function addDaysISO(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function diffDaysISO(a: string, b: string): number {
  const [ya, ma, da] = a.split('-').map(Number);
  const [yb, mb, db] = b.split('-').map(Number);
  const ta = Date.UTC(ya, (ma || 1) - 1, da || 1);
  const tb = Date.UTC(yb, (mb || 1) - 1, db || 1);
  return Math.round((tb - ta) / 86400000);
}

/**
 * Calculates fire streak stats from habit records keyed by YYYY-MM-DD.
 * An ongoing streak ending yesterday stays alive until today concludes.
 */
export function computeHabitStreaks(
  rows: HabitStreakRow[],
  todayStr: string = getLocalDateIST()
): HabitStreakStats {
  const fireDatesSet = new Set<string>();
  for (const r of rows) {
    if (Number(r.streak_qualified) === 1 && /^\d{4}-\d{2}-\d{2}$/.test(r.habit_date)) {
      fireDatesSet.add(r.habit_date);
    }
  }

  const sortedFireDates = Array.from(fireDatesSet).sort();

  // Current streak: count backwards from today (or yesterday if today isn't checked yet)
  let currentStreak = 0;
  let cursor = fireDatesSet.has(todayStr) ? todayStr : addDaysISO(todayStr, -1);
  while (fireDatesSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysISO(cursor, -1);
  }

  // Longest streak across all recorded dates
  let longestStreak = 0;
  let run = 0;
  for (let i = 0; i < sortedFireDates.length; i++) {
    if (i === 0 || diffDaysISO(sortedFireDates[i - 1], sortedFireDates[i]) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
  }

  return {
    currentStreak,
    longestStreak,
    totalFireDays: sortedFireDates.length,
    fireDates: sortedFireDates,
  };
}
