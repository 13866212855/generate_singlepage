import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser, toSafeUser } from '@/lib/auth/session';
import { getTeacherClassIds } from '@/lib/platform/teacherScope';

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: '未登录或会话已失效' }, { status: 401 });
  }
  return NextResponse.json({
    user: toSafeUser(user),
    classIds: user.role === 'teacher' ? getTeacherClassIds(user.id) : [],
  });
}
