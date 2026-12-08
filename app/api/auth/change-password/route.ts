import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getDb } from '@/lib/db';
import { getAuthMode } from '@/lib/auth/config';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { platformChangePassword, platformLogin } from '@/lib/platform/client';
import { AuthError, mapPlatformErrorToAuthError } from '@/lib/platform/errors';

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: '请先登录' }, { status: 401 });
  }

  let body: { oldPassword?: unknown; newPassword?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求体格式错误' }, { status: 400 });
  }

  const oldPassword = typeof body.oldPassword === 'string' ? body.oldPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  if (!oldPassword || !newPassword) {
    return NextResponse.json({ error: '请输入原密码和新密码' }, { status: 400 });
  }
  if (newPassword.length < 6) {
    return NextResponse.json({ error: '新密码长度至少为 6 位' }, { status: 400 });
  }

  const db = getDb();
  const now = new Date().toISOString();

  // Local mode OR local super admin always verifies & updates locally
  if (getAuthMode() === 'local' || user.role === 'admin' || !user.platform_user_id) {
    if (!bcrypt.compareSync(oldPassword, user.password_hash)) {
      return NextResponse.json({ error: '原密码不正确' }, { status: 400 });
    }
    const newHash = bcrypt.hashSync(newPassword, 10);
    db.prepare(
      'UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?'
    ).run(newHash, now, user.id);
    return NextResponse.json({ message: '密码修改成功' });
  }

  // Platform mode: authenticate via platform login to get short-lived token, then call platform password change
  try {
    const platUsername = user.platform_username || user.username;
    const loginRes = await platformLogin(platUsername, oldPassword);
    await platformChangePassword(loginRes.token, oldPassword, newPassword);
    db.prepare(
      'UPDATE users SET must_change_password = 0, updated_at = ? WHERE id = ?'
    ).run(now, user.id);
    return NextResponse.json({ message: '密码已同步修改到个性化学习平台' });
  } catch (err) {
    const authErr = err instanceof AuthError ? err : mapPlatformErrorToAuthError(err);
    if (authErr.code === 'INVALID_CREDENTIALS') {
      return NextResponse.json({ error: '原密码不正确' }, { status: 400 });
    }
    return NextResponse.json({ error: authErr.message, code: authErr.code }, { status: authErr.status });
  }
}
