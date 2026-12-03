import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { discoverAndStoreNearbyHospitals, haversineKm } from '@/lib/hospitalDiscovery';
import { RowDataPacket } from 'mysql2';

interface DoctorRow extends RowDataPacket {
  id: number;
  name: string;
  specialization: string;
  gender: 'female' | 'male' | 'other';
  hospital_name: string;
  hospital_address: string | null;
  latitude: number | null;
  longitude: number | null;
  contact_number: string | null;
  availability_status: string;
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const motherIdParam = request.nextUrl.searchParams.get('motherId');

    // Return specific mother + precalculated nearby hospitals + ranked female gynecologists
    if (motherIdParam) {
      const motherId = Number(motherIdParam);
      const motherRows = await query<RowDataPacket[]>(
        `SELECT m.*,
          da.id AS assignment_id,
          da.doctor_id AS current_doctor_id,
          da.consultation_status,
          da.urgency AS current_urgency,
          da.referral_notes AS current_referral_notes,
          da.appointed_at,
          d.name AS assigned_doctor_real_name,
          d.hospital_name AS assigned_hospital_real_name,
          d.specialization AS assigned_doctor_spec
         FROM mothers m
         LEFT JOIN doctor_assignments da ON da.mother_id = m.id
         LEFT JOIN doctors d ON d.id = COALESCE(da.doctor_id, m.assigned_doctor_id)
         WHERE m.id = ?
         ORDER BY da.appointed_at DESC
         LIMIT 1`,
        [motherId]
      );

      if (!motherRows.length) {
        return NextResponse.json({ error: 'Mother not found' }, { status: 404 });
      }
      const mother = motherRows[0];

      // Fetch stored nearby hospitals; recalculate if missing OR if stale distant (>30km) registry fallback was cached earlier
      let nearbyHospitals = await query<RowDataPacket[]>(
        `SELECT mnh.*, d.name AS matched_doctor_name, d.specialization AS matched_doctor_specialization,
                d.gender AS matched_doctor_gender, d.contact_number AS matched_doctor_contact
         FROM mother_nearby_hospitals mnh
         LEFT JOIN doctors d ON mnh.matched_doctor_id = d.id
         WHERE mnh.mother_id = ?
         ORDER BY mnh.distance_km ASC`,
        [motherId]
      );

      const onlyStaleFarFallback =
        nearbyHospitals.length > 0 &&
        nearbyHospitals.every((h) => h.source === 'registry' && Number(h.distance_km) > 30);

      if ((nearbyHospitals.length === 0 || onlyStaleFarFallback) && mother.latitude != null && mother.longitude != null) {
        await discoverAndStoreNearbyHospitals(
          motherId,
          Number(mother.latitude),
          Number(mother.longitude)
        );
        nearbyHospitals = await query<RowDataPacket[]>(
          `SELECT mnh.*, d.name AS matched_doctor_name, d.specialization AS matched_doctor_specialization,
                  d.gender AS matched_doctor_gender, d.contact_number AS matched_doctor_contact
           FROM mother_nearby_hospitals mnh
           LEFT JOIN doctors d ON mnh.matched_doctor_id = d.id
           WHERE mnh.mother_id = ?
           ORDER BY mnh.distance_km ASC`,
          [motherId]
        );
      }

      // Load all available doctors, prioritizing female gynecologists & proximity to mother
      const doctors = await query<DoctorRow[]>(
        `SELECT id, name, specialization, gender, hospital_name, hospital_address,
                latitude, longitude, contact_number, availability_status
         FROM doctors
         ORDER BY FIELD(gender, 'female', 'other', 'male'), FIELD(availability_status, 'available', 'busy', 'off_duty'), name ASC`
      );

      const mLat = mother.latitude != null ? Number(mother.latitude) : null;
      const mLng = mother.longitude != null ? Number(mother.longitude) : null;

      const nearbyHospitalNames = new Set(
        nearbyHospitals.map((h) => String(h.hospital_name).toLowerCase())
      );

      const rankedDoctors = doctors
        .map((doc) => {
          const dist =
            mLat != null && mLng != null && doc.latitude != null && doc.longitude != null
              ? haversineKm(mLat, mLng, Number(doc.latitude), Number(doc.longitude))
              : null;
          const matchesNearbyHospital = nearbyHospitalNames.has(
            String(doc.hospital_name).toLowerCase()
          );
          return {
            ...doc,
            distance_km: dist,
            matches_nearby_hospital: matchesNearbyHospital,
          };
        })
        .sort((a, b) => {
          if (a.matches_nearby_hospital !== b.matches_nearby_hospital) {
            return a.matches_nearby_hospital ? -1 : 1;
          }
          if (a.gender !== b.gender) {
            return a.gender === 'female' ? -1 : 1;
          }
          return (a.distance_km ?? 999) - (b.distance_km ?? 999);
        });

      return NextResponse.json({
        mother,
        nearbyHospitals,
        doctors: rankedDoctors,
      });
    }

    // List all mothers with their current doctor assignment status
    const mothers = await query<RowDataPacket[]>(
      `SELECT m.id, m.name, m.age, m.week, m.village, m.address, m.risk_level, m.risk_score,
              m.bp, m.hb_level, m.glucose_level, m.existing_conditions, m.ai_risk_explanation,
              m.assigned_doctor_id, m.assigned_doctor, m.nearest_hospital, m.latitude, m.longitude,
              (SELECT da.consultation_status FROM doctor_assignments da WHERE da.mother_id = m.id ORDER BY da.appointed_at DESC LIMIT 1) AS consultation_status,
              (SELECT da.urgency FROM doctor_assignments da WHERE da.mother_id = m.id ORDER BY da.appointed_at DESC LIMIT 1) AS referral_urgency,
              (SELECT d.name FROM doctors d WHERE d.id = m.assigned_doctor_id LIMIT 1) AS doctor_name_linked,
              (SELECT COUNT(*) FROM mother_nearby_hospitals mnh WHERE mnh.mother_id = m.id) AS nearby_hospital_count
       FROM mothers m
       ORDER BY FIELD(m.risk_level, 'red', 'yellow', 'green'), m.risk_score DESC, m.created_at DESC`
    );

    return NextResponse.json({ mothers });
  } catch (error) {
    console.error('GET /api/asha/doctors error:', error);
    return NextResponse.json({ error: 'Failed to load doctor referrals' }, { status: 500 });
  }
}

// POST /api/asha/doctors — Appoint a specific doctor to a mother
export async function POST(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const body = await request.json();
    const motherId = Number(body.mother_id);
    const doctorId = Number(body.doctor_id);
    const urgency = (body.urgency || 'routine') as 'critical' | 'high' | 'moderate' | 'routine';
    const referralNotes = String(body.referral_notes || '').trim();

    if (!motherId || !doctorId) {
      return NextResponse.json({ error: 'mother_id and doctor_id are required' }, { status: 400 });
    }

    const [motherRows, doctorRows] = await Promise.all([
      query<RowDataPacket[]>('SELECT * FROM mothers WHERE id = ?', [motherId]),
      query<RowDataPacket[]>('SELECT * FROM doctors WHERE id = ?', [doctorId]),
    ]);

    if (!motherRows.length) {
      return NextResponse.json({ error: 'Mother not found' }, { status: 404 });
    }
    if (!doctorRows.length) {
      return NextResponse.json({ error: 'Doctor not found' }, { status: 404 });
    }

    const mother = motherRows[0];
    const doctor = doctorRows[0];

    const distanceKm =
      body.distance_km != null
        ? Number(body.distance_km)
        : mother.latitude != null &&
          mother.longitude != null &&
          doctor.latitude != null &&
          doctor.longitude != null
        ? haversineKm(
            Number(mother.latitude),
            Number(mother.longitude),
            Number(doctor.latitude),
            Number(doctor.longitude)
          )
        : null;

    const hospitalName = String(body.hospital_name || doctor.hospital_name);

    // Keep one active assignment per mother-doctor or replace previous pending assignment cleanly
    await execute('DELETE FROM doctor_assignments WHERE mother_id = ?', [motherId]);
    const insertRes = await execute(
      `INSERT INTO doctor_assignments (
        mother_id, doctor_id, asha_user_id, asha_name, hospital_name, distance_km,
        urgency, referral_notes, consultation_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        motherId,
        doctorId,
        auth.user.id,
        auth.user.name,
        hospitalName,
        distanceKm,
        urgency,
        referralNotes || `${mother.risk_level?.toUpperCase()} risk ANC referral by ${auth.user.name}`,
      ]
    );

    // Sync mothers table
    await execute(
      `UPDATE mothers
       SET assigned_doctor_id = ?, assigned_doctor = ?, nearest_hospital = ?, updated_at = NOW()
       WHERE id = ?`,
      [doctorId, doctor.name, hospitalName, motherId]
    );

    // Also create a linked appointment row for Doctor/Mother visibility
    const todayStr = new Date().toISOString().split('T')[0];
    await execute(
      `INSERT INTO appointments (mother_id, mother_name, date, time, type, assigned_doctor, assigned_asha_id, status, location, notes)
       VALUES (?, ?, ?, '11:00', ?, ?, ?, 'scheduled', ?, ?)`,
      [
        motherId,
        mother.name,
        mother.next_anc || todayStr,
        `OB-GYN Referral (${urgency.toUpperCase()})`,
        doctor.name,
        auth.user.worker_id || String(auth.user.id),
        hospitalName,
        referralNotes,
      ]
    );

    const created = await query<RowDataPacket[]>(
      `SELECT da.*, d.name AS doctor_name, d.specialization, d.contact_number
       FROM doctor_assignments da
       JOIN doctors d ON da.doctor_id = d.id
       WHERE da.id = ?`,
      [insertRes.insertId]
    );

    return NextResponse.json({ assignment: created[0] }, { status: 201 });
  } catch (error) {
    console.error('POST /api/asha/doctors error:', error);
    return NextResponse.json({ error: 'Failed to appoint doctor' }, { status: 500 });
  }
}
