import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { DbUser, getDb } from '@/lib/db';
import { getAuthMode } from '@/lib/auth/config';
import { checkRateLimit } from '@/lib/auth/rateLimit';
import { attachSessionCookie, signPortalToken, toSafeUser } from '@/lib/auth/session';

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, 'auth_register');
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `注册请求过于频繁，请 ${rate.retryAfterSec} 秒后再试` },
      { status: 429 }
    );
  }

  if (getAuthMode() === 'platform') {
    return NextResponse.json(
      { error: '当前账号由个性化学习平台统一管理，请前往平台注册后再登录', code: 'REGISTRATION_DISABLED' },
      { status: 403 }
    );
  }

  let body: { username?: unknown; password?: unknown; name?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求体格式错误' }, { status: 400 });
  }

  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';

  if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
    return NextResponse.json(
      { error: '用户名需为 3~32 位字母、数字、下划线或点号' },
      { status: 400 }
    );
  }
  if (password.length < 6) {
    return NextResponse.json({ error: '密码长度至少为 6 位' }, { status: 400 });
  }
  if (!name || name.length > 32) {
    return NextResponse.json({ error: '请填写真实姓名（不超过 32 字）' }, { status: 400 });
  }

  try {
    const db = getDb();
    const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (exists) {
      return NextResponse.json({ error: '该用户名已被注册' }, { status: 409 });
    }

    const id = `tch-loc-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const hash = bcrypt.hashSync(password, 10);

    db.prepare(
      `INSERT INTO users (
        id, username, password_hash, name, role, is_disabled, must_change_password,
        created_at, updated_at, platform_status
      ) VALUES (?, ?, ?, ?, 'teacher', 0, 0, ?, ?, 'ok')`
    ).run(id, username, hash, name, now, now);

    const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUser;
    const token = signPortalToken({
      sub: created.id,
      username: created.username,
      role: 'teacher',
    });

    const res = NextResponse.json({ user: toSafeUser(created), classIds: [] }, { status: 201 });
    attachSessionCookie(res, token, req);
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '注册失败';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
