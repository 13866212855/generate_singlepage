import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getAuthMode, getPlatformBaseUrl } from '@/lib/auth/config';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getPlatformStatusSnapshot } from '@/lib/platform/client';

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ error: '请先登录' }, { status: 401 });
  if (user.role !== 'admin') return NextResponse.json({ error: '仅系统管理员可查看' }, { status: 403 });

  const db = getDb();
  const boundUsers = (
    db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role != 'admin' AND platform_user_id IS NOT NULL").get() as {
      cnt: number;
    }
  ).cnt;
  const unboundUsers = (
    db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role != 'admin' AND platform_user_id IS NULL").get() as {
      cnt: number;
    }
  ).cnt;
  const alignedClasses = (
    db.prepare('SELECT COUNT(*) as cnt FROM classes WHERE platform_class_id IS NOT NULL').get() as {
      cnt: number;
    }
  ).cnt;
  const unalignedClasses = (
    db.prepare('SELECT COUNT(*) as cnt FROM classes WHERE platform_class_id IS NULL').get() as {
      cnt: number;
    }
  ).cnt;

  return NextResponse.json({
    authMode: getAuthMode(),
    platformBaseUrl: getPlatformBaseUrl(),
    connection: getPlatformStatusSnapshot(),
    counts: {
      boundUsers,
      unboundUsers,
      alignedClasses,
      unalignedClasses,
    },
  });
}
