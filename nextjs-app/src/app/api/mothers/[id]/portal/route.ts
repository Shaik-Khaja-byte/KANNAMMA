import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/mysql';
import { computeHabitStreaks, getLocalDateIST } from '@/lib/motherStreaks';
import { RowDataPacket } from 'mysql2';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const motherId = Number(params.id);
    if (!Number.isFinite(motherId) || motherId <= 0) {
      return NextResponse.json({ error: 'Invalid mother id' }, { status: 400 });
    }

    const motherRows = await query<RowDataPacket[]>('SELECT * FROM mothers WHERE id = ?', [motherId]);
    if (motherRows.length === 0) {
      return NextResponse.json({ error: 'Mother not found' }, { status: 404 });
    }
    const mother = motherRows[0];

    const todayParam = request.nextUrl.searchParams.get('today');
    const todayStr = todayParam && /^\d{4}-\d{2}-\d{2}$/.test(todayParam) ? todayParam : getLocalDateIST();

    const [
      ashaRows,
      doctorRows,
      assignments,
      nearbyHospitals,
      ancCheckups,
      appointments,
      reports,
      prescriptions,
      medicines,
      habits,
      journalEntries,
    ] = await Promise.all([
      query<RowDataPacket[]>(
        `SELECT id, name, phone, worker_id, region, sector, assigned_village
         FROM users
         WHERE role = 'asha' AND (id = ? OR name = ?)
         ORDER BY status = 'active' DESC
         LIMIT 1`,
        [mother.assigned_asha_id || 0, mother.assigned_asha_name || '']
      ),
      query<RowDataPacket[]>(
        `SELECT id, name, specialization, gender, hospital_name, hospital_address, contact_number, availability_status
         FROM doctors
         WHERE id = ? OR name = ?
         LIMIT 1`,
        [mother.assigned_doctor_id || 0, mother.assigned_doctor || '']
      ),
      query<RowDataPacket[]>(
        `SELECT da.*, d.name AS doctor_name, d.specialization, d.contact_number AS doctor_phone
         FROM doctor_assignments da
         LEFT JOIN doctors d ON d.id = da.doctor_id
         WHERE da.mother_id = ?
         ORDER BY da.appointed_at DESC`,
        [motherId]
      ),
      query<RowDataPacket[]>(
        `SELECT * FROM mother_nearby_hospitals WHERE mother_id = ? ORDER BY distance_km ASC LIMIT 6`,
        [motherId]
      ),
      query<RowDataPacket[]>(
        `SELECT * FROM anc_checkups WHERE mother_id = ? ORDER BY checkup_date DESC, visit_number DESC, id DESC`,
        [motherId]
      ),
      query<RowDataPacket[]>(
        `SELECT * FROM appointments WHERE mother_id = ? ORDER BY date ASC, time ASC`,
        [motherId]
      ),
      query<RowDataPacket[]>(
        `SELECT * FROM reports WHERE mother_id = ? ORDER BY date DESC, id DESC`,
        [motherId]
      ),
      query<RowDataPacket[]>(
        `SELECT * FROM prescriptions WHERE patient_id = ? ORDER BY date DESC, id DESC`,
        [motherId]
      ),
      query<RowDataPacket[]>(
        `SELECT pm.* FROM prescription_medicines pm
         INNER JOIN prescriptions p ON p.id = pm.prescription_id
         WHERE p.patient_id = ?`,
        [motherId]
      ),
      query<RowDataPacket[]>(
        `SELECT * FROM mother_daily_habits WHERE mother_id = ? ORDER BY habit_date ASC`,
        [motherId]
      ),
      query<RowDataPacket[]>(
        `SELECT * FROM journal_entries WHERE mother_id = ? ORDER BY date DESC, created_at DESC, id DESC`,
        [motherId]
      ),
    ]);

    const medsByPrescription = new Map<number, RowDataPacket[]>();
    for (const m of medicines) {
      const pid = Number(m.prescription_id);
      const list = medsByPrescription.get(pid) || [];
      list.push(m);
      medsByPrescription.set(pid, list);
    }

    const enrichedPrescriptions = prescriptions.map((p) => ({
      ...p,
      medicines: medsByPrescription.get(Number(p.id)) || [],
    }));

    const streakStats = computeHabitStreaks(
      habits.map((h) => ({
        habit_date: String(h.habit_date),
        streak_qualified: Number(h.streak_qualified),
        completed_count: Number(h.completed_count),
      })),
      todayStr
    );

    return NextResponse.json({
      mother,
      ashaWorker: ashaRows[0] || null,
      doctor: doctorRows[0] || null,
      doctorAssignments: assignments,
      nearbyHospitals,
      ancCheckups,
      appointments,
      reports,
      prescriptions: enrichedPrescriptions,
      habits,
      streakStats,
      journalEntries,
      today: todayStr,
    });
  } catch (error) {
    console.error('GET /api/mothers/[id]/portal error:', error);
    return NextResponse.json({ error: 'Failed to load mother portal' }, { status: 500 });
  }
}
