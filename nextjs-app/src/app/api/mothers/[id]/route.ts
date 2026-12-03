import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { getSessionTokenFromRequest, validateSessionToken } from '@/lib/auth';
import { discoverAndStoreNearbyHospitals } from '@/lib/hospitalDiscovery';
import { RowDataPacket } from 'mysql2';

// GET /api/mothers/[id]
export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const rows = await query<RowDataPacket[]>('SELECT * FROM mothers WHERE id = ?', [params.id]);
    if (!rows || rows.length === 0) {
      return NextResponse.json({ error: 'Mother not found' }, { status: 404 });
    }
    return NextResponse.json(rows[0]);
  } catch (error) {
    console.error('GET /api/mothers/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PUT /api/mothers/[id] — Update mother record
export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await request.json();

    const fields: string[] = [];
    const values: unknown[] = [];

    const allowedFields: Record<string, string> = {
      name: 'name',
      age: 'age',
      husband_name: 'husband_name',
      phone: 'phone',
      alt_phone: 'alt_phone',
      address: 'address',
      village: 'village',
      sub_center: 'sub_center',
      hamlet: 'hamlet',
      district: 'district',
      latitude: 'latitude',
      longitude: 'longitude',
      week: 'week',
      gravida: 'gravida',
      parity: 'parity',
      lmp: 'lmp',
      edd: 'edd',
      existing_conditions: 'existing_conditions',
      risk_level: 'risk_level',
      risk_score: 'risk_score',
      blood_group: 'blood_group',
      hb_level: 'hb_level',
      bp: 'bp',
      weight: 'weight',
      next_anc: 'next_anc',
      ifa_tablets_given: 'ifa_tablets_given',
      tt_doses: 'tt_doses',
      anc_visits_completed: 'anc_visits_completed',
      compliance_rate: 'compliance_rate',
      assigned_doctor: 'assigned_doctor',
      assigned_doctor_id: 'assigned_doctor_id',
      assigned_asha_id: 'assigned_asha_id',
      assigned_asha_name: 'assigned_asha_name',
      doctor_notes: 'doctor_notes',
      ai_risk_explanation: 'ai_risk_explanation',
      glucose_level: 'glucose_level',
      height_cm: 'height_cm',
      mcp_card_number: 'mcp_card_number',
      hiv_status: 'hiv_status',
      vdrl_status: 'vdrl_status',
      hbsag_status: 'hbsag_status',
      emergency_contact: 'emergency_contact',
      nearest_hospital: 'nearest_hospital',
      missed_checkins: 'missed_checkins',
      missed_meds_count: 'missed_meds_count',
      prescriptions_text: 'prescriptions_text',
    };

    for (const [key, col] of Object.entries(allowedFields)) {
      if (body[key] !== undefined) {
        fields.push(`\`${col}\` = ?`);
        values.push(body[key]);
      }
    }

    if (fields.length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    fields.push('`updated_at` = NOW()');
    values.push(params.id);

    await execute(`UPDATE mothers SET ${fields.join(', ')} WHERE id = ?`, values);
    const updated = await query<RowDataPacket[]>('SELECT * FROM mothers WHERE id = ?', [params.id]);

    if (
      updated[0] &&
      (body.latitude !== undefined || body.longitude !== undefined) &&
      updated[0].latitude != null &&
      updated[0].longitude != null
    ) {
      try {
        await discoverAndStoreNearbyHospitals(
          Number(params.id),
          Number(updated[0].latitude),
          Number(updated[0].longitude)
        );
      } catch (err) {
        console.warn('Nearby hospital re-discovery failed:', err);
      }
    }

    return NextResponse.json(updated[0] || {});
  } catch (error) {
    console.error('PUT /api/mothers/[id] error:', error);
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 });
  }
}

// DELETE /api/mothers/[id] — Remove mother record with audit note
export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const existing = await query<RowDataPacket[]>('SELECT id, name, village FROM mothers WHERE id = ?', [params.id]);
    if (!existing || existing.length === 0) {
      return NextResponse.json({ error: 'Mother not found' }, { status: 404 });
    }

    let reason = request.nextUrl.searchParams.get('reason') || '';
    try {
      const body = await request.json();
      if (body?.reason) reason = String(body.reason);
    } catch {
      // No JSON body provided
    }

    let ashaUserId: number | null = null;
    let ashaName = 'ASHA Worker';
    const token = await getSessionTokenFromRequest(request);
    if (token) {
      const user = await validateSessionToken(token);
      if (user) {
        ashaUserId = user.id;
        ashaName = user.name;
      }
    }

    await execute(
      `INSERT INTO asha_audit_logs (asha_user_id, asha_name, action, entity_type, entity_id, entity_name, note)
       VALUES (?, ?, 'DELETE', 'mother', ?, ?, ?)`,
      [ashaUserId, ashaName, existing[0].id, existing[0].name, reason || 'Removed from ASHA registry']
    );

    // Clean up linked nearby hospitals, doctor assignments, and scheduled appointments
    await execute('DELETE FROM mother_nearby_hospitals WHERE mother_id = ?', [params.id]);
    await execute('DELETE FROM doctor_assignments WHERE mother_id = ?', [params.id]);
    await execute('DELETE FROM appointments WHERE mother_id = ?', [params.id]);

    const result = await execute('DELETE FROM mothers WHERE id = ?', [params.id]);
    if (result.affectedRows === 0) {
      return NextResponse.json({ error: 'Mother not found' }, { status: 404 });
    }

    return NextResponse.json({
      message: 'Mother deleted successfully',
      id: Number(params.id),
      auditRecorded: true,
    });
  } catch (error) {
    console.error('DELETE /api/mothers/[id] error:', error);
    return NextResponse.json({ error: 'Failed to delete mother' }, { status: 500 });
  }
}
