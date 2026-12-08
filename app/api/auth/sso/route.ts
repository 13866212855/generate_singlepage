import { NextRequest, NextResponse } from 'next/server';
import { getAuthMode, isSsoEnabled } from '@/lib/auth/config';
import { checkRateLimit } from '@/lib/auth/rateLimit';
import { attachSessionCookie, signPortalToken, toSafeUser } from '@/lib/auth/session';
import {
  platformGetMe,
  platformGetSubjectTeacherInfo,
  platformGetTeacherClassInfo,
} from '@/lib/platform/client';
import { AuthError, mapPlatformErrorToAuthError } from '@/lib/platform/errors';
import { ensureTeacherPlatformRoleAllowed, syncPlatformTeacher } from '@/lib/platform/memberSync';
import { getTeacherClassIds } from '@/lib/platform/teacherScope';

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, 'auth_login');
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `请求过于频繁，请 ${rate.retryAfterSec} 秒后再试` },
      { status: 429 }
    );
  }

  if (getAuthMode() !== 'platform' || !isSsoEnabled()) {
    return NextResponse.json(
      {
        error:
          getAuthMode() !== 'platform'
            ? '当前处于本地独立模式，未启用平台单点登录'
            : '当前已关闭平台单点登录（PLATFORM_SSO_ENABLED=false），请使用账号密码登录',
        code: 'SSO_DISABLED',
      },
      { status: 403 }
    );
  }

  let body: { token?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求体格式错误' }, { status: 400 });
  }

  const platformToken = typeof body.token === 'string' ? body.token : '';

  try {
    const meRes = await platformGetMe(platformToken);
    const kind = ensureTeacherPlatformRoleAllowed(meRes.user.role);

    const classes =
      kind === 'homeroom'
        ? await platformGetTeacherClassInfo(platformToken)
        : await platformGetSubjectTeacherInfo(platformToken);

    const syncedUser = await syncPlatformTeacher(meRes.user, {
      mode: 'sso',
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
