import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { DbUser, getDb } from '@/lib/db';
import { getAuthMode } from '@/lib/auth/config';
import { checkRateLimit } from '@/lib/auth/rateLimit';
import { attachSessionCookie, signPortalToken, toSafeUser } from '@/lib/auth/session';
import {
  platformGetSubjectTeacherInfo,
  platformGetTeacherClassInfo,
  platformLogin,
} from '@/lib/platform/client';
import { AuthError, mapPlatformErrorToAuthError } from '@/lib/platform/errors';
import { ensureTeacherPlatformRoleAllowed, syncPlatformTeacher } from '@/lib/platform/memberSync';
import { getTeacherClassIds } from '@/lib/platform/teacherScope';

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, 'auth_login');
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `登录尝试过于频繁，请 ${rate.retryAfterSec} 秒后再试` },
      { status: 429 }
    );
  }

  let body: { username?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求体格式错误' }, { status: 400 });
  }

  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!username || !password) {
    return NextResponse.json({ error: '请输入用户名和密码' }, { status: 400 });
  }

  const db = getDb();

  try {
    // Super Admin stays local in both local and platform modes
    const localAdmin = db
      .prepare("SELECT * FROM users WHERE username = ? AND role = 'admin' AND platform_user_id IS NULL LIMIT 1")
      .get(username) as DbUser | undefined;

    if (localAdmin) {
      if (!bcrypt.compareSync(password, localAdmin.password_hash)) {
        return NextResponse.json({ error: '账号或密码错误' }, { status: 401 });
      }
      if (localAdmin.is_disabled === 1) {
        return NextResponse.json({ error: '该管理员账号已被禁用' }, { status: 403 });
      }
      const token = signPortalToken({
        sub: localAdmin.id,
        username: localAdmin.username,
        role: 'admin',
      });
      const res = NextResponse.json({ user: toSafeUser(localAdmin), classIds: [] });
      attachSessionCookie(res, token, req);
      return res;
    }

    if (getAuthMode() === 'local') {
      const localUser = db
        .prepare('SELECT * FROM users WHERE username = ? LIMIT 1')
        .get(username) as DbUser | undefined;

      if (!localUser || !bcrypt.compareSync(password, localUser.password_hash)) {
        return NextResponse.json({ error: '账号或密码错误' }, { status: 401 });
      }
      if (localUser.is_disabled === 1) {
        return NextResponse.json({ error: '账号已被禁用，请联系管理员' }, { status: 403 });
      }
      if (localUser.role !== 'teacher' && localUser.role !== 'admin') {
        return NextResponse.json({ error: '本应用仅限教师与管理员登录' }, { status: 403 });
      }

      const token = signPortalToken({
        sub: localUser.id,
        username: localUser.username,
        role: localUser.role,
      });
      const res = NextResponse.json({
        user: toSafeUser(localUser),
        classIds: getTeacherClassIds(localUser.id),
      });
      attachSessionCookie(res, token, req);
      return res;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : '登录服务初始化失败';
    return NextResponse.json({ error: msg, code: 'CONFIG_ERROR' }, { status: 500 });
  }

  // Platform mode: proxy to personlearning
  try {
    const loginRes = await platformLogin(username, password);
    const kind = ensureTeacherPlatformRoleAllowed(loginRes.user.role);

    const classes =
      kind === 'homeroom'
        ? await platformGetTeacherClassInfo(loginRes.token)
        : await platformGetSubjectTeacherInfo(loginRes.token);

    const syncedUser = await syncPlatformTeacher(loginRes.user, {
      mode: 'password',
      password,
      classes,
    });

    const portalToken = signPortalToken({
      sub: syncedUser.id,
      username: syncedUser.username,
      role: 'teacher',
      pid: syncedUser.platform_user_id ?? undefined,
    });

    const res = NextResponse.json({
      user: toSafeUser(syncedUser),
      classIds: getTeacherClassIds(syncedUser.id),
    });
    attachSessionCookie(res, portalToken, req);
    return res;
  } catch (err) {
    const authErr = err instanceof AuthError ? err : mapPlatformErrorToAuthError(err);
    return NextResponse.json({ error: authErr.message, code: authErr.code }, { status: authErr.status });
  }
}
