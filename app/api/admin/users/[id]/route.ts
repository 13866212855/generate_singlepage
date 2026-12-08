import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { DbUser, getDb } from '@/lib/db';
import { getAuthMode } from '@/lib/auth/config';
import { getAuthenticatedUser, toSafeUser } from '@/lib/auth/session';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await getAuthenticatedUser(req);
  if (!admin) return NextResponse.json({ error: '请先登录' }, { status: 401 });
  if (admin.role !== 'admin') return NextResponse.json({ error: '仅系统管理员可执行此操作' }, { status: 403 });

  const { id } = await context.params;
  const db = getDb();
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUser | undefined;
  if (!target) {
    return NextResponse.json({ error: '用户不存在' }, { status: 404 });
  }

  let body: { isDisabled?: unknown; name?: unknown; role?: unknown; newPassword?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求体格式错误' }, { status: 400 });
  }

  const now = new Date().toISOString();

  // Platform mode forbids member profile/role/password mutations (only local disable toggle allowed)
  const hasMemberWrite =
    body.name !== undefined || body.role !== undefined || body.newPassword !== undefined;
  if (hasMemberWrite && getAuthMode() === 'platform' && target.role !== 'admin') {
    return NextResponse.json(
      { error: '平台模式下姓名、角色与密码由个性化学习平台统一维护，本地禁止修改', code: 'MEMBER_MANAGEMENT_DISABLED' },
      { status: 403 }
    );
  }

  if (typeof body.isDisabled === 'boolean') {
    if (target.id === admin.id && body.isDisabled) {
      return NextResponse.json({ error: '不能禁用当前登录的管理员账号' }, { status: 400 });
    }
    db.prepare('UPDATE users SET is_disabled = ?, updated_at = ? WHERE id = ?').run(
      body.isDisabled ? 1 : 0,
      now,
      target.id
    );
    db.prepare(
      'INSERT INTO admin_logs (id, admin_id, action, detail, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(
      `log-${crypto.randomUUID().slice(0, 8)}`,
      admin.id,
      body.isDisabled ? 'DISABLE_USER' : 'ENABLE_USER',
      target.username,
      now
    );
  }

  if (typeof body.name === 'string' && body.name.trim()) {
    db.prepare('UPDATE users SET name = ?, updated_at = ? WHERE id = ?').run(
      body.name.trim(),
      now,
      target.id
    );
  }

  if (body.role === 'teacher' || body.role === 'admin') {
    if (target.id === admin.id && body.role !== 'admin') {
      return NextResponse.json({ error: '不能降级当前管理员自身角色' }, { status: 400 });
    }
    db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(
      body.role,
      now,
      target.id
    );
  }

  if (typeof body.newPassword === 'string' && body.newPassword.length > 0) {
    if (body.newPassword.length < 6) {
      return NextResponse.json({ error: '新密码长度至少为 6 位' }, { status: 400 });
    }
    const hash = bcrypt.hashSync(body.newPassword, 10);
    db.prepare(
      'UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = ? WHERE id = ?'
    ).run(hash, now, target.id);
  }

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(target.id) as DbUser;
  return NextResponse.json({ user: toSafeUser(updated) });
}
