import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { DbTeachingDemo, getDb } from '@/lib/db';
import { getAuthenticatedUser } from '@/lib/auth/session';

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: '请先登录' }, { status: 401 });
  }
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT id, owner_id, title, subject, grade, html, created_at, updated_at FROM teaching_demos WHERE owner_id = ? ORDER BY created_at DESC LIMIT 30'
    )
    .all(user.id) as DbTeachingDemo[];

  return NextResponse.json({
    demos: rows.map((r) => ({
      id: r.id,
      title: r.title,
      subject: r.subject,
      grade: r.grade,
      html: r.html,
      createdAt: r.created_at,
    })),
  });
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: '请先登录' }, { status: 401 });
  }

  let body: { title?: unknown; subject?: unknown; grade?: unknown; html?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求体格式错误' }, { status: 400 });
  }

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const subject = typeof body.subject === 'string' ? body.subject.trim() : '其他';
  const grade = typeof body.grade === 'string' ? body.grade.trim() : '高中';
  const html = typeof body.html === 'string' ? body.html : '';

  if (!title || !html) {
    return NextResponse.json({ error: '标题与 HTML 内容不能为空' }, { status: 400 });
  }

  const db = getDb();
  const id = `demo-${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO teaching_demos (id, owner_id, title, subject, grade, html, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, user.id, title, subject, grade, html, now, now);

  return NextResponse.json(
    {
      demo: {
        id,
        title,
        subject,
        grade,
        html,
        createdAt: now,
      },
    },
    { status: 201 }
  );
}
