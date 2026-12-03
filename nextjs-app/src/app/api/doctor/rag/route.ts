import { NextRequest, NextResponse } from 'next/server';
import { execute } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { recomputeAndPersistMotherClinical } from '@/lib/recomputeMotherClinical';

export const dynamic = 'force-dynamic';

// POST /api/doctor/rag — Re-run Hybrid Longitudinal Risk + Medical Textbook RAG for an appointed mother
export async function POST(request: NextRequest) {
  const auth = await requireAuth(request, ['doctor', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const body = await request.json();
    const motherId = Number(body.motherId || body.mother_id);
    if (!Number.isFinite(motherId) || motherId <= 0) {
      return NextResponse.json({ error: 'Valid motherId is required' }, { status: 400 });
    }

    const doctorNotes =
      typeof body.doctorNotes === 'string' ? body.doctorNotes.trim() : undefined;

    if (doctorNotes !== undefined) {
      await execute('UPDATE mothers SET doctor_notes = ? WHERE id = ?', [doctorNotes, motherId]);
    }

    const result = await recomputeAndPersistMotherClinical(motherId, {
      doctorNotes,
    });

    if (!result) {
      return NextResponse.json({ error: 'Mother not found' }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('POST /api/doctor/rag error:', error);
    return NextResponse.json({ error: 'Failed to run clinical textbook RAG' }, { status: 500 });
  }
}
