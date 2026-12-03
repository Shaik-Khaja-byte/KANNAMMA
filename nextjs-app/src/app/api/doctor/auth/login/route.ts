import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import {
  verifyPassword,
  createSession,
  recordLoginAttempt,
  checkRateLimit,
  SESSION_COOKIE_OPTIONS,
  UserRow,
} from '@/lib/auth';
import { RowDataPacket } from 'mysql2';

interface DoctorAuthRow extends RowDataPacket {
  id: number;
  user_id: number | null;
  name: string;
  specialization: string;
  gender: 'female' | 'male' | 'other';
  hospital_name: string;
  hospital_address: string | null;
  contact_number: string | null;
  availability_status: string;
  password_hash: string;
}

function toUsername(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const doctorName = String(body.name || body.identifier || '').trim();
    const password = String(body.password || '');

    if (!doctorName || !password) {
      return NextResponse.json(
        { error: 'Doctor name and password are required.' },
        { status: 400 }
      );
    }

    const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || '127.0.0.1';
    const rateKey = `doc:${doctorName.toLowerCase()}`;
    const rateCheck = await checkRateLimit(rateKey, clientIp);
    if (rateCheck.blocked) {
      return NextResponse.json(
        { error: 'Too many failed attempts. Please wait 15 minutes before trying again.' },
        { status: 429 }
      );
    }

    // Match doctor by exact name (case-insensitive) or without "Dr." prefix
    const normalizedInput = doctorName.toLowerCase().replace(/^dr\.?\s*/i, '').trim();
    const docs = await query<DoctorAuthRow[]>(
      `SELECT * FROM doctors
       WHERE LOWER(name) = LOWER(?)
          OR LOWER(REPLACE(REPLACE(name, 'Dr. ', ''), 'Dr ', '')) = ?
       LIMIT 1`,
      [doctorName, normalizedInput]
    );

    if (!docs || docs.length === 0) {
      await recordLoginAttempt(rateKey, clientIp, false);
      return NextResponse.json(
        { error: 'Doctor not found. Please check your registered doctor name.' },
        { status: 401 }
      );
    }

    const doctor = docs[0];
    const valid = await verifyPassword(password, doctor.password_hash);
    if (!valid) {
      await recordLoginAttempt(rateKey, clientIp, false);
      return NextResponse.json(
        { error: 'Invalid doctor name or password.' },
        { status: 401 }
      );
    }

    // Ensure linked users row exists for unified middleware & session validation
    let userRow: UserRow | null = null;
    if (doctor.user_id) {
      const uRows = await query<UserRow[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [doctor.user_id]);
      if (uRows.length > 0) userRow = uRows[0];
    }

    if (!userRow) {
      const username = toUsername(doctor.name);
      const byUsername = await query<UserRow[]>('SELECT * FROM users WHERE username = ? LIMIT 1', [username]);
      if (byUsername.length > 0) {
        userRow = byUsername[0];
      } else {
        const res = await execute(
          `INSERT INTO users (username, phone, name, role, password_hash, facility_code, status, must_change_password)
           VALUES (?, ?, ?, 'doctor', ?, ?, 'active', 0)`,
          [username, doctor.contact_number, doctor.name, doctor.password_hash, doctor.hospital_name.slice(0, 40)]
        );
        const created = await query<UserRow[]>('SELECT * FROM users WHERE id = ?', [res.insertId]);
        userRow = created[0];
      }
      await execute('UPDATE doctors SET user_id = ? WHERE id = ?', [userRow.id, doctor.id]);
    }

    if (userRow.status !== 'active') {
      return NextResponse.json({ error: 'Doctor account is disabled.' }, { status: 403 });
    }

    const { cookieValue } = await createSession({
      id: userRow.id,
      username: userRow.username,
      phone: userRow.phone,
      name: doctor.name,
      role: 'doctor',
      worker_id: userRow.worker_id,
      license_number: userRow.license_number,
      facility_code: doctor.hospital_name,
      status: userRow.status,
      must_change_password: false,
      created_at: userRow.created_at,
    });

    await recordLoginAttempt(rateKey, clientIp, true);

    const response = NextResponse.json({
      message: 'Doctor authentication successful',
      doctor: {
        id: doctor.id,
        name: doctor.name,
        specialization: doctor.specialization,
        gender: doctor.gender,
        hospital_name: doctor.hospital_name,
        hospital_address: doctor.hospital_address,
        contact_number: doctor.contact_number,
        availability_status: doctor.availability_status,
      },
    });

    response.cookies.set(SESSION_COOKIE_OPTIONS.name, cookieValue, {
      ...SESSION_COOKIE_OPTIONS,
    });

    return response;
  } catch (error) {
    console.error('POST /api/doctor/auth/login error:', error);
    return NextResponse.json({ error: 'Doctor login service failed' }, { status: 500 });
  }
}
