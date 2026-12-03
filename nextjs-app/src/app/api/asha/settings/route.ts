import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { RowDataPacket } from 'mysql2';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const rows = await query<RowDataPacket[]>('SELECT * FROM asha_settings WHERE asha_user_id = ?', [
      auth.user.id,
    ]);
    if (rows.length === 0) {
      return NextResponse.json({
        asha_user_id: auth.user.id,
        bp_systolic_threshold: 140,
        bp_diastolic_threshold: 90,
        hb_threshold: 10.0,
        glucose_threshold: 140,
        sms_reminders_enabled: 1,
        ivr_reminders_enabled: 1,
        preferred_language: 'en',
      });
    }
    return NextResponse.json(rows[0]);
  } catch (error) {
    console.error('GET /api/asha/settings error:', error);
    return NextResponse.json({ error: 'Failed to load settings' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const body = await request.json();
    await execute(
      `INSERT INTO asha_settings (
        asha_user_id, bp_systolic_threshold, bp_diastolic_threshold, hb_threshold,
        glucose_threshold, sms_reminders_enabled, ivr_reminders_enabled, preferred_language
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        bp_systolic_threshold = VALUES(bp_systolic_threshold),
        bp_diastolic_threshold = VALUES(bp_diastolic_threshold),
        hb_threshold = VALUES(hb_threshold),
        glucose_threshold = VALUES(glucose_threshold),
        sms_reminders_enabled = VALUES(sms_reminders_enabled),
        ivr_reminders_enabled = VALUES(ivr_reminders_enabled),
        preferred_language = VALUES(preferred_language)`,
      [
        auth.user.id,
        Number(body.bp_systolic_threshold ?? 140),
        Number(body.bp_diastolic_threshold ?? 90),
        Number(body.hb_threshold ?? 10.0),
        Number(body.glucose_threshold ?? 140),
        body.sms_reminders_enabled ? 1 : 0,
        body.ivr_reminders_enabled ? 1 : 0,
        body.preferred_language || 'en',
      ]
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('PUT /api/asha/settings error:', error);
    return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
  }
}
