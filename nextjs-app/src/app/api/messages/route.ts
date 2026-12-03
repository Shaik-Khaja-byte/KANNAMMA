import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/mysql';
import { RowDataPacket } from 'mysql2';

// POST /api/messages
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const sql = `
      INSERT INTO messages (
        sender_type, sender_id, recipient_id, recipient_name, recipient_type, content, \`read\`, module
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const result = await execute(sql, [
      body.sender_type || body.senderType || body.sender || 'system',
      body.sender_id || body.senderId || '',
      body.recipient_id || body.recipientId || '',
      body.recipient_name || body.recipientName || '',
      body.recipient_type || body.recipientType || '',
      body.content || '',
      body.read ? 1 : 0,
      body.module || 'general',
    ]);

    const messages = await query<RowDataPacket[]>('SELECT * FROM messages WHERE id = ?', [result.insertId]);
    return NextResponse.json(messages[0] || { id: result.insertId }, { status: 201 });
  } catch (error) {
    console.error('POST /api/messages error:', error);
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
  }
}

// GET /api/messages
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const moduleName = searchParams.get('module');
    const recipientId = searchParams.get('recipient_id');
    const senderId = searchParams.get('sender_id');

    let sql = 'SELECT * FROM messages WHERE 1=1';
    const params: unknown[] = [];

    if (moduleName) {
      sql += ' AND module = ?';
      params.push(moduleName);
    }
    if (recipientId) {
      sql += ' AND (recipient_id = ? OR sender_id = ?)';
      params.push(recipientId, recipientId);
    }
    if (senderId) {
      sql += ' AND sender_id = ?';
      params.push(senderId);
    }

    sql += ' ORDER BY created_at ASC';
    const messages = await query<RowDataPacket[]>(sql, params);
    return NextResponse.json(messages);
  } catch (error) {
    console.error('GET /api/messages error:', error);
    return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 });
  }
}
