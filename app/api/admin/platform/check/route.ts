import { NextRequest, NextResponse } from 'next/server';
import { getAuthMode } from '@/lib/auth/config';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { platformHealthCheck } from '@/lib/platform/client';

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ error: '请先登录' }, { status: 401 });
  if (user.role !== 'admin') return NextResponse.json({ error: '仅系统管理员可操作' }, { status: 403 });
  if (getAuthMode() !== 'platform') {
    return NextResponse.json({ error: '当前处于 local 模式，未启用平台对接' }, { status: 400 });
  }

  const result = await platformHealthCheck();
  return NextResponse.json(result, { status: result.ok ? 200 : 503 });
}
