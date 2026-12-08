import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { DbClass, getDb } from '@/lib/db';
import { getAuthMode } from '@/lib/auth/config';
import { getAuthenticatedUser } from '@/lib/auth/session';

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ error: '请先登录' }, { status: 401 });
  if (user.role !== 'admin') return NextResponse.json({ error: '仅系统管理员可操作' }, { status: 403 });
  if (getAuthMode() !== 'platform') {
    return NextResponse.json({ error: '仅平台模式下可执行班级对齐' }, { status: 400 });
  }

  let body: { localClassId?: unknown; platformClassId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求体格式错误' }, { status: 400 });
  }

  const localClassId = typeof body.localClassId === 'string' ? body.localClassId.trim() : '';
  const platformClassId = Number(body.platformClassId);
  if (!localClassId || !Number.isInteger(platformClassId) || platformClassId <= 0) {
    return NextResponse.json({ error: '请提供有效的本地班级与平台班级编号' }, { status: 400 });
  }

  const db = getDb();
  const targetLocal = db.prepare('SELECT * FROM classes WHERE id = ?').get(localClassId) as
    | DbClass
    | undefined;
  if (!targetLocal) {
    return NextResponse.json({ error: '本地班级不存在' }, { status: 404 });
  }

  const conflict = db
    .prepare('SELECT id, name FROM classes WHERE platform_class_id = ? AND id != ?')
    .get(platformClassId, localClassId) as { id: string; name: string } | undefined;
  if (conflict) {
    return NextResponse.json(
      { error: `该平台班级已对应另一个本地班级（${conflict.name}）` },
      { status: 409 }
    );
  }

  const now = new Date().toISOString();
  db.prepare(
    'UPDATE classes SET platform_class_id = ?, platform_synced_at = ? WHERE id = ?'
  ).run(platformClassId, now, localClassId);

  db.prepare(
    'INSERT INTO admin_logs (id, admin_id, action, detail, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(
    `log-${crypto.randomUUID().slice(0, 8)}`,
    user.id,
    'ALIGN_CLASS',
    `${localClassId} -> platform_class_id=${platformClassId}`,
    now
  );

  const updated = db.prepare('SELECT * FROM classes WHERE id = ?').get(localClassId) as DbClass;
  return NextResponse.json({ classItem: updated });
}
