import { NextRequest, NextResponse } from 'next/server';
import { DbClass, getDb } from '@/lib/db';
import { getAuthMode } from '@/lib/auth/config';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { PlatformClassItem, platformGetPublicClasses } from '@/lib/platform/client';

function normalizeClassName(s: string): string {
  return s.replace(/[\s()（）班年级]/g, '').toLowerCase();
}

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ error: '请先登录' }, { status: 401 });
  if (user.role !== 'admin') return NextResponse.json({ error: '仅系统管理员可操作' }, { status: 403 });
  if (getAuthMode() !== 'platform') {
    return NextResponse.json({ error: '仅平台模式下可进行班级对齐' }, { status: 400 });
  }

  const db = getDb();
  const localClasses = db.prepare('SELECT * FROM classes ORDER BY created_at ASC').all() as DbClass[];

  let platformClasses: PlatformClassItem[] = [];
  let platformReachable = true;
  try {
    platformClasses = await platformGetPublicClasses({ forceRefresh: true, fallbackToCache: true });
  } catch {
    platformReachable = false;
  }

  const candidates = localClasses.map((lc) => {
    const normLocal = normalizeClassName(`${lc.grade_level || ''}${lc.name}`);
    const suggested = platformClasses.find((pc) => {
      const normPlat = normalizeClassName(`${pc.grade_level || ''}${pc.class_name}`);
      return normPlat === normLocal || normalizeClassName(pc.class_name) === normalizeClassName(lc.name);
    });
    return {
      localClass: lc,
      suggestedPlatformClassId: suggested?.id ?? null,
    };
  });

  return NextResponse.json({
    platformReachable,
    platformClasses,
    candidates,
  });
}
