import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { RowDataPacket } from 'mysql2';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const rows = await query<RowDataPacket[]>(
      `SELECT dt.*, m.name AS mother_name, m.village
       FROM daily_tasks dt
       LEFT JOIN mothers m ON dt.mother_id = m.id
       ORDER BY FIELD(dt.status, 'pending', 'completed'), FIELD(dt.priority, 'high', 'medium', 'low'), dt.created_at DESC`
    );
    return NextResponse.json(rows);
  } catch (error) {
    console.error('GET /api/asha/tasks error:', error);
    return NextResponse.json({ error: 'Failed to load tasks' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const body = await request.json();
    if (!body.title) {
      return NextResponse.json({ error: 'Task title is required' }, { status: 400 });
    }

    const res = await execute(
      `INSERT INTO daily_tasks (asha_user_id, mother_id, task_type, title, description, priority, status, due_date)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
      [
        auth.user.id,
        body.mother_id ? Number(body.mother_id) : null,
        body.task_type || 'followup',
        String(body.title).trim(),
        body.description || '',
        body.priority || 'medium',
        body.due_date || new Date().toISOString().split('T')[0],
      ]
    );

    const rows = await query<RowDataPacket[]>('SELECT * FROM daily_tasks WHERE id = ?', [res.insertId]);
    return NextResponse.json(rows[0], { status: 201 });
  } catch (error) {
    console.error('POST /api/asha/tasks error:', error);
    return NextResponse.json({ error: 'Failed to create task' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const body = await request.json();
    if (!body.id) {
      return NextResponse.json({ error: 'Task id is required' }, { status: 400 });
    }

    const nextStatus = body.status === 'completed' ? 'completed' : 'pending';
    await execute(
      `UPDATE daily_tasks SET status = ?, completed_at = ${nextStatus === 'completed' ? 'NOW()' : 'NULL'} WHERE id = ?`,
      [nextStatus, Number(body.id)]
    );

    const rows = await query<RowDataPacket[]>('SELECT * FROM daily_tasks WHERE id = ?', [Number(body.id)]);
    return NextResponse.json(rows[0] || {});
  } catch (error) {
    console.error('PATCH /api/asha/tasks error:', error);
    return NextResponse.json({ error: 'Failed to update task' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAuth(request, ['asha', 'admin']);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const id = request.nextUrl.searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'Task id is required' }, { status: 400 });
    await execute('DELETE FROM daily_tasks WHERE id = ?', [Number(id)]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/asha/tasks error:', error);
    return NextResponse.json({ error: 'Failed to delete task' }, { status: 500 });
  }
}
