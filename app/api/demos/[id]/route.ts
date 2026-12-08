import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getAuthenticatedUser } from '@/lib/auth/session';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: '请先登录' }, { status: 401 });
  }
  const { id } = await context.params;
  const db = getDb();
  const result = db
    .prepare('DELETE FROM teaching_demos WHERE id = ? AND owner_id = ?')
    .run(id, user.id);

  if (result.changes === 0) {
    return NextResponse.json({ error: '记录不存在或无权删除' }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
