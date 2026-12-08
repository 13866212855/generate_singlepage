import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { DbUser, getDb } from '@/lib/db';
import { getAuthMode } from '@/lib/auth/config';
import { getAuthenticatedUser, toSafeUser } from '@/lib/auth/session';

async function requireAdmin(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return { error: NextResponse.json({ error: '请先登录' }, { status: 401 }) };
  }
  if (user.role !== 'admin') {
    return { error: NextResponse.json({ error: '仅系统管理员可执行此操作' }, { status: 403 }) };
  }
  return { user };
}

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const db = getDb();
  const users = db.prepare('SELECT * FROM users ORDER BY created_at DESC').all() as DbUser[];
  const demoCounts = db
    .prepare('SELECT owner_id, COUNT(*) as cnt FROM teaching_demos GROUP BY owner_id')
    .all() as Array<{ owner_id: string; cnt: number }>;
  const countMap = new Map(demoCounts.map((r) => [r.owner_id, r.cnt]));

  const rels = db
    .prepare(
      `SELECT ct.teacher_id, ct.relation, c.id as class_id, c.name as class_name
       FROM class_teachers ct
       JOIN classes c ON c.id = ct.class_id`
    )
    .all() as Array<{ teacher_id: string; relation: string; class_id: string; class_name: string }>;

  const relMap = new Map<string, Array<{ classId: string; className: string; relation: string }>>();
  for (const r of rels) {
    const list = relMap.get(r.teacher_id) || [];
    list.push({ classId: r.class_id, className: r.class_name, relation: r.relation });
    relMap.set(r.teacher_id, list);
  }

  return NextResponse.json({
    users: users.map((u) => ({
      ...toSafeUser(u),
      demoCount: countMap.get(u.id) || 0,
      classes: relMap.get(u.id) || [],
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  if (getAuthMode() === 'platform') {
    return NextResponse.json(
      { error: '平台模式下成员账号由个性化学习平台统一创建，本地禁止新建成员', code: 'MEMBER_MANAGEMENT_DISABLED' },
      { status: 403 }
    );
  }

  let body: { username?: unknown; password?: unknown; name?: unknown; role?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求体格式错误' }, { status: 400 });
  }

  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const role = body.role === 'admin' ? 'admin' : 'teacher';

  if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
    return NextResponse.json({ error: '用户名需为 3~32 位字母、数字、下划线或点号' }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json({ error: '初始密码至少 6 位' }, { status: 400 });
  }
  if (!name) {
    return NextResponse.json({ error: '请填写姓名' }, { status: 400 });
  }

  const db = getDb();
  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (exists) {
    return NextResponse.json({ error: '该用户名已存在' }, { status: 409 });
  }

  const id = `${role === 'admin' ? 'adm' : 'tch'}-loc-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  const hash = bcrypt.hashSync(password, 10);

  db.prepare(
    `INSERT INTO users (
      id, username, password_hash, name, role, is_disabled, must_change_password,
      created_at, updated_at, platform_status
    ) VALUES (?, ?, ?, ?, ?, 0, 1, ?, ?, 'ok')`
  ).run(id, username, hash, name, role, now, now);

  db.prepare(
    'INSERT INTO admin_logs (id, admin_id, action, detail, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(`log-${crypto.randomUUID().slice(0, 8)}`, auth.user.id, 'CREATE_USER', `${username} (${role})`, now);

  const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUser;
  return NextResponse.json({ user: toSafeUser(created) }, { status: 201 });
}
