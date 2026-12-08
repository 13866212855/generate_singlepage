import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { DbUser, getDb } from '@/lib/db';
import { getAuthMode } from '@/lib/auth/config';
import { getAuthenticatedUser, toSafeUser } from '@/lib/auth/session';

export async function POST(req: NextRequest) {
  const admin = await getAuthenticatedUser(req);
  if (!admin) return NextResponse.json({ error: '请先登录' }, { status: 401 });
  if (admin.role !== 'admin') return NextResponse.json({ error: '仅系统管理员可操作' }, { status: 403 });
  if (getAuthMode() !== 'platform') {
    return NextResponse.json({ error: '仅平台模式下可合并旧账号' }, { status: 400 });
  }

  let body: { legacyUserId?: unknown; platformUserIdLocal?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求体格式错误' }, { status: 400 });
  }

  const legacyUserId = typeof body.legacyUserId === 'string' ? body.legacyUserId.trim() : '';
  const platformUserIdLocal =
    typeof body.platformUserIdLocal === 'string' ? body.platformUserIdLocal.trim() : '';

  if (!legacyUserId || !platformUserIdLocal || legacyUserId === platformUserIdLocal) {
    return NextResponse.json({ error: '请选择不同的未绑定旧账号与已绑定平台账号' }, { status: 400 });
  }

  const db = getDb();
  const legacy = db.prepare('SELECT * FROM users WHERE id = ?').get(legacyUserId) as DbUser | undefined;
  const mirror = db.prepare('SELECT * FROM users WHERE id = ?').get(platformUserIdLocal) as
    | DbUser
    | undefined;

  if (!legacy || !mirror) {
    return NextResponse.json({ error: '所选账号不存在' }, { status: 404 });
  }
  if (legacy.role === 'admin' || mirror.role === 'admin') {
    return NextResponse.json({ error: '不允许合并管理员账号' }, { status: 400 });
  }
  if (legacy.platform_user_id !== null) {
    return NextResponse.json({ error: '源账号已经绑定了平台账号' }, { status: 400 });
  }
  if (mirror.platform_user_id === null) {
    return NextResponse.json({ error: '目标账号尚未绑定平台账号' }, { status: 400 });
  }
  if (legacy.role !== mirror.role) {
    return NextResponse.json({ error: '仅支持同角色账号合并' }, { status: 400 });
  }

  const now = new Date().toISOString();

  const mergeTx = db.transaction(() => {
    const mergedDisabled = legacy.is_disabled === 1 || mirror.is_disabled === 1 ? 1 : 0;

    // 1. Migrate any records created under mirror row back onto legacy row
    db.prepare('UPDATE teaching_demos SET owner_id = ? WHERE owner_id = ?').run(legacy.id, mirror.id);
    db.prepare('UPDATE classes SET teacher_id = ? WHERE teacher_id = ?').run(legacy.id, mirror.id);
    db.prepare('UPDATE users SET teacher_id = ? WHERE teacher_id = ?').run(legacy.id, mirror.id);
    db.prepare('UPDATE admin_logs SET admin_id = ? WHERE admin_id = ?').run(legacy.id, mirror.id);

    const mirrorRels = db
      .prepare('SELECT class_id, relation FROM class_teachers WHERE teacher_id = ?')
      .all(mirror.id) as Array<{ class_id: string; relation: string }>;
    for (const r of mirrorRels) {
      db.prepare(
        `INSERT INTO class_teachers (class_id, teacher_id, relation)
         VALUES (?, ?, ?)
         ON CONFLICT(class_id, teacher_id) DO UPDATE SET relation = excluded.relation`
      ).run(r.class_id, legacy.id, r.relation);
    }
    db.prepare('DELETE FROM class_teachers WHERE teacher_id = ?').run(mirror.id);

    // 2. Delete mirror row first to clear unique index on platform_user_id
    db.prepare('DELETE FROM users WHERE id = ?').run(mirror.id);

    // 3. Re-bind platform identity columns onto legacy row, preserving disabled state
    db.prepare(
      `UPDATE users SET
        platform_user_id = ?,
        platform_username = ?,
        platform_role = ?,
        platform_status = ?,
        platform_synced_at = ?,
        platform_class_id = ?,
        name = ?,
        is_disabled = ?,
        updated_at = ?
       WHERE id = ?`
    ).run(
      mirror.platform_user_id,
      mirror.platform_username,
      mirror.platform_role,
      mirror.platform_status || 'ok',
      mirror.platform_synced_at || now,
      mirror.platform_class_id,
      mirror.name,
      mergedDisabled,
      now,
      legacy.id
    );

    db.prepare(
      'INSERT INTO admin_logs (id, admin_id, action, detail, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(
      `log-${crypto.randomUUID().slice(0, 8)}`,
      admin.id,
      'MERGE_LEGACY_USER',
      `${legacy.username} (${legacy.id}) <- ${mirror.username} (${mirror.id}, pid=${mirror.platform_user_id})`,
      now
    );
  });

  mergeTx();

  const merged = db.prepare('SELECT * FROM users WHERE id = ?').get(legacy.id) as DbUser;
  return NextResponse.json({ user: toSafeUser(merged) });
}
