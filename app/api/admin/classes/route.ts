import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { DbClass, getDb } from '@/lib/db';
import { getAuthMode } from '@/lib/auth/config';
import { getAuthenticatedUser } from '@/lib/auth/session';

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ error: '请先登录' }, { status: 401 });
  if (user.role !== 'admin') return NextResponse.json({ error: '仅系统管理员可执行此操作' }, { status: 403 });

  const db = getDb();
  const classes = db.prepare('SELECT * FROM classes ORDER BY created_at DESC').all() as DbClass[];
  return NextResponse.json({ classes });
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ error: '请先登录' }, { status: 401 });
  if (user.role !== 'admin') return NextResponse.json({ error: '仅系统管理员可执行此操作' }, { status: 403 });

  if (getAuthMode() === 'platform') {
    return NextResponse.json(
      { error: '平台模式下班级由个性化学习平台统一管理，本地禁止新建班级', code: 'MEMBER_MANAGEMENT_DISABLED' },
      { status: 403 }
    );
  }

  let body: { name?: unknown; gradeLevel?: unknown; teacherId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求体格式错误' }, { status: 400 });
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const gradeLevel = typeof body.gradeLevel === 'string' ? body.gradeLevel.trim() : null;
  const teacherId = typeof body.teacherId === 'string' && body.teacherId.trim() ? body.teacherId.trim() : null;

  if (!name) {
    return NextResponse.json({ error: '请填写班级名称' }, { status: 400 });
  }

  const db = getDb();
  const id = `cls-loc-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  db.prepare(
    'INSERT INTO classes (id, name, grade_level, teacher_id, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, name, gradeLevel, teacherId, now);

  if (teacherId) {
    db.prepare(
      `INSERT INTO class_teachers (class_id, teacher_id, relation)
       VALUES (?, ?, 'legacy')
       ON CONFLICT(class_id, teacher_id) DO NOTHING`
    ).run(id, teacherId);
  }

  const created = db.prepare('SELECT * FROM classes WHERE id = ?').get(id) as DbClass;
  return NextResponse.json({ classItem: created }, { status: 201 });
}
