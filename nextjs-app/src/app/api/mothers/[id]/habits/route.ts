import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { computeHabitStreaks, getLocalDateIST } from '@/lib/motherStreaks';
import { RowDataPacket } from 'mysql2';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const motherId = Number(params.id);
    if (!Number.isFinite(motherId) || motherId <= 0) {
      return NextResponse.json({ error: 'Invalid mother id' }, { status: 400 });
    }

    const todayParam = request.nextUrl.searchParams.get('today');
    const todayStr = todayParam && /^\d{4}-\d{2}-\d{2}$/.test(todayParam) ? todayParam : getLocalDateIST();

    const allHabits = await query<RowDataPacket[]>(
      `SELECT * FROM mother_daily_habits WHERE mother_id = ? ORDER BY habit_date ASC`,
      [motherId]
    );

    const streakStats = computeHabitStreaks(
      allHabits.map((h) => ({
        habit_date: String(h.habit_date),
        streak_qualified: Number(h.streak_qualified),
        completed_count: Number(h.completed_count),
      })),
      todayStr
    );

    const monthParam = request.nextUrl.searchParams.get('month');
    const habits =
      monthParam && /^\d{4}-\d{2}$/.test(monthParam)
        ? allHabits.filter((h) => String(h.habit_date).startsWith(monthParam))
        : allHabits;

    return NextResponse.json({ habits, streakStats, today: todayStr });
  } catch (error) {
    console.error('GET /api/mothers/[id]/habits error:', error);
    return NextResponse.json({ error: 'Failed to load habit logs' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const motherId = Number(params.id);
    if (!Number.isFinite(motherId) || motherId <= 0) {
      return NextResponse.json({ error: 'Invalid mother id' }, { status: 400 });
    }

    const body = await request.json();
    const habitDate = String(body.habit_date || body.date || getLocalDateIST()).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(habitDate)) {
      return NextResponse.json({ error: 'Invalid date format (expected YYYY-MM-DD)' }, { status: 400 });
    }

    const ifaTaken = body.ifa_taken ? 1 : 0;
    const hydrationDone = body.hydration_done ? 1 : 0;
    const walkDone = body.walk_done ? 1 : 0;
    const customText = typeof body.custom_habit_text === 'string' ? body.custom_habit_text.trim().slice(0, 255) : null;
    const customDone = body.custom_habit_done ? 1 : 0;

    const completedCount = ifaTaken + hydrationDone + walkDone;
    const streakQualified = completedCount === 3 ? 1 : 0;

    await execute(
      `INSERT INTO mother_daily_habits (
        mother_id, habit_date, ifa_taken, hydration_done, walk_done,
        custom_habit_text, custom_habit_done, completed_count, streak_qualified
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        ifa_taken = VALUES(ifa_taken),
        hydration_done = VALUES(hydration_done),
        walk_done = VALUES(walk_done),
        custom_habit_text = COALESCE(VALUES(custom_habit_text), custom_habit_text),
        custom_habit_done = VALUES(custom_habit_done),
        completed_count = VALUES(completed_count),
        streak_qualified = VALUES(streak_qualified)`,
      [
        motherId,
        habitDate,
        ifaTaken,
        hydrationDone,
        walkDone,
        customText,
        customDone,
        completedCount,
        streakQualified,
      ]
    );

    const todayStr =
      body.today && /^\d{4}-\d{2}-\d{2}$/.test(String(body.today))
        ? String(body.today)
        : getLocalDateIST();

    const allHabits = await query<RowDataPacket[]>(
      `SELECT * FROM mother_daily_habits WHERE mother_id = ? ORDER BY habit_date ASC`,
      [motherId]
    );
    const saved = allHabits.find((h) => String(h.habit_date) === habitDate) || null;
    const streakStats = computeHabitStreaks(
      allHabits.map((h) => ({
        habit_date: String(h.habit_date),
        streak_qualified: Number(h.streak_qualified),
        completed_count: Number(h.completed_count),
      })),
      todayStr
    );

    return NextResponse.json({ habit: saved, habits: allHabits, streakStats });
  } catch (error) {
    console.error('POST /api/mothers/[id]/habits error:', error);
    return NextResponse.json({ error: 'Failed to save daily care habit' }, { status: 500 });
  }
}
