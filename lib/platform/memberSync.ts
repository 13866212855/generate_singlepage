import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { DbClass, DbUser, getDb } from '@/lib/db';
import { AuthError } from './errors';
import {
  PlatformTeacherClassInfo,
  PlatformUserBasic,
  resolvePlatformClassName,
} from './client';

export interface SyncTeacherOptions {
  mode: 'password' | 'sso';
  password?: string;
  classes: PlatformTeacherClassInfo[];
}

export function ensureTeacherPlatformRoleAllowed(platformRole: string): 'homeroom' | 'subject' {
  if (platformRole === 'teacher') return 'homeroom';
  if (platformRole === 'subject_teacher') return 'subject';
  if (platformRole === 'student') {
    throw new AuthError(403, 'ROLE_NOT_ALLOWED', '本应用仅限教师使用，学生账号暂不可登录');
  }
  throw new AuthError(403, 'ROLE_NOT_ALLOWED', '您的平台角色（家长或平台管理员）无权使用本应用');
}

function setClassPrimaryTeacher(localClassId: string, newTeacherId: string): void {
  const db = getDb();
  const cls = db.prepare('SELECT id, teacher_id FROM classes WHERE id = ?').get(localClassId) as
    | { id: string; teacher_id: string | null }
    | undefined;
  if (!cls) return;

  const oldTeacherId = cls.teacher_id;
  if (oldTeacherId && oldTeacherId !== newTeacherId) {
    const oldTeacher = db
      .prepare('SELECT platform_user_id FROM users WHERE id = ?')
      .get(oldTeacherId) as { platform_user_id: number | null } | undefined;

    const oldRel = db
      .prepare('SELECT relation FROM class_teachers WHERE class_id = ? AND teacher_id = ?')
      .get(localClassId, oldTeacherId) as { relation: string } | undefined;

    // Only preserve as legacy when the previous owner is an unbound local teacher
    // (never re-grant legacy access to a platform-bound homeroom teacher who was replaced)
    if (oldTeacher && oldTeacher.platform_user_id === null && (!oldRel || oldRel.relation === 'legacy')) {
      db.prepare(
        `INSERT INTO class_teachers (class_id, teacher_id, relation)
         VALUES (?, ?, 'legacy')
         ON CONFLICT(class_id, teacher_id) DO UPDATE SET relation = 'legacy'`
      ).run(localClassId, oldTeacherId);
    }
  }

  db.prepare('UPDATE classes SET teacher_id = ? WHERE id = ?').run(newTeacherId, localClassId);
}

async function syncTeacherRelations(
  localTeacherId: string,
  relationKind: 'homeroom' | 'subject',
  platformClasses: PlatformTeacherClassInfo[]
): Promise<void> {
  const db = getDb();
  const now = new Date().toISOString();
  const targetLocalClassIds: string[] = [];

  for (const pc of platformClasses) {
    const resolved = await resolvePlatformClassName(pc.id, pc.className, pc.gradeLevel);

    // Check if an aligned local class already exists for this platform_class_id
    let cls = db
      .prepare('SELECT * FROM classes WHERE platform_class_id = ?')
      .get(pc.id) as DbClass | undefined;

    if (!cls) {
      const mirrorId = `cls-plat-${pc.id}`;
      db.prepare(
        `INSERT INTO classes (id, name, grade_level, teacher_id, platform_class_id, platform_synced_at, created_at)
         VALUES (?, ?, ?, NULL, ?, ?, ?)`
      ).run(mirrorId, resolved.name, resolved.gradeLevel, pc.id, now, now);
      cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(mirrorId) as DbClass;
    } else {
      db.prepare(
        'UPDATE classes SET name = ?, grade_level = COALESCE(?, grade_level), platform_synced_at = ? WHERE id = ?'
      ).run(resolved.name, resolved.gradeLevel, now, cls.id);
    }

    targetLocalClassIds.push(cls.id);

    if (relationKind === 'homeroom') {
      // Remove any OTHER teacher's homeroom relation on this class (platform has 1 homeroom per class)
      db.prepare(
        "DELETE FROM class_teachers WHERE class_id = ? AND teacher_id != ? AND relation = 'homeroom'"
      ).run(cls.id, localTeacherId);

      db.prepare(
        `INSERT INTO class_teachers (class_id, teacher_id, relation)
         VALUES (?, ?, 'homeroom')
         ON CONFLICT(class_id, teacher_id) DO UPDATE SET relation = 'homeroom'`
      ).run(cls.id, localTeacherId);

      setClassPrimaryTeacher(cls.id, localTeacherId);
    } else {
      db.prepare(
        `INSERT INTO class_teachers (class_id, teacher_id, relation)
         VALUES (?, ?, 'subject')
         ON CONFLICT(class_id, teacher_id) DO UPDATE SET relation = 'subject'`
      ).run(cls.id, localTeacherId);

      // Subject teacher becomes primary only if class currently has no primary teacher
      if (!cls.teacher_id) {
        setClassPrimaryTeacher(cls.id, localTeacherId);
      }
    }
  }

  // Cleanup stale platform relations across BOTH homeroom and subject
  const existingRels = db
    .prepare(
      "SELECT class_id FROM class_teachers WHERE teacher_id = ? AND relation IN ('homeroom', 'subject')"
    )
    .all(localTeacherId) as Array<{ class_id: string }>;

  const targetSet = new Set(targetLocalClassIds);
  for (const row of existingRels) {
    if (!targetSet.has(row.class_id)) {
      db.prepare(
        "DELETE FROM class_teachers WHERE class_id = ? AND teacher_id = ? AND relation IN ('homeroom', 'subject')"
      ).run(row.class_id, localTeacherId);

      const cls = db
        .prepare('SELECT teacher_id FROM classes WHERE id = ?')
        .get(row.class_id) as { teacher_id: string | null } | undefined;
      if (cls && cls.teacher_id === localTeacherId) {
        db.prepare('UPDATE classes SET teacher_id = NULL WHERE id = ?').run(row.class_id);
        db.prepare(
          'UPDATE users SET teacher_id = NULL WHERE class_id = ? AND teacher_id = ?'
        ).run(row.class_id, localTeacherId);
      }
    }
  }
}

export async function syncPlatformTeacher(
  member: PlatformUserBasic,
  options: SyncTeacherOptions
): Promise<DbUser> {
  const relationKind = ensureTeacherPlatformRoleAllowed(member.role);
  const db = getDb();
  const now = new Date().toISOString();

  // 1. Lookup by platform_user_id
  let localUser = db
    .prepare('SELECT * FROM users WHERE platform_user_id = ?')
    .get(member.id) as DbUser | undefined;

  // 2. Claim unbound legacy local teacher account if not yet bound
  if (!localUser) {
    const candidate = db
      .prepare(
        "SELECT * FROM users WHERE platform_user_id IS NULL AND username = ? AND role = 'teacher' LIMIT 1"
      )
      .get(member.username) as DbUser | undefined;

    if (candidate) {
      let claimed = false;
      if (options.mode === 'password' && options.password) {
        claimed = bcrypt.compareSync(options.password, candidate.password_hash);
      } else if (options.mode === 'sso') {
        claimed = candidate.name.trim() === member.name.trim();
      }
      if (claimed) {
        db.prepare(
          `UPDATE users SET
            platform_user_id = ?,
            platform_username = ?,
            platform_role = ?,
            platform_status = 'ok',
            platform_synced_at = ?,
            name = ?,
            updated_at = ?
           WHERE id = ?`
        ).run(member.id, member.username, member.role, now, member.name, now, candidate.id);
        localUser = db.prepare('SELECT * FROM users WHERE id = ?').get(candidate.id) as DbUser;
      }
    }
  }

  // 3. Create mirror row if still not found
  if (!localUser) {
    const mirrorId = `tch-plat-${member.id}`;
    const conflict = db
      .prepare('SELECT id FROM users WHERE username = ?')
      .get(member.username) as { id: string } | undefined;
    const localUsername = conflict ? `${member.username}#${member.id}` : member.username;
    const unguessableHash = bcrypt.hashSync(crypto.randomBytes(24).toString('hex'), 8);
    const mustChange = options.mode === 'password' && options.password === '111111' ? 1 : 0;

    db.prepare(
      `INSERT INTO users (
        id, username, password_hash, name, role, is_disabled, must_change_password,
        created_at, updated_at, platform_user_id, platform_username, platform_role,
        platform_status, platform_synced_at
      ) VALUES (?, ?, ?, ?, 'teacher', 0, ?, ?, ?, ?, ?, ?, 'ok', ?)`
    ).run(
      mirrorId,
      localUsername,
      unguessableHash,
      member.name,
      mustChange,
      now,
      now,
      member.id,
      member.username,
      member.role,
      now
    );
    localUser = db.prepare('SELECT * FROM users WHERE id = ?').get(mirrorId) as DbUser;
  } else {
    const mustChange =
      options.mode === 'password' && options.password === '111111'
        ? 1
        : localUser.must_change_password;

    db.prepare(
      `UPDATE users SET
        name = ?,
        platform_username = ?,
        platform_role = ?,
        platform_status = 'ok',
        platform_synced_at = ?,
        must_change_password = ?,
        updated_at = ?
       WHERE id = ?`
    ).run(member.name, member.username, member.role, now, mustChange, now, localUser.id);
    localUser = db.prepare('SELECT * FROM users WHERE id = ?').get(localUser.id) as DbUser;
  }

  if (localUser.is_disabled === 1) {
    throw new AuthError(403, 'ACCOUNT_DISABLED', '该账号已被本地管理员禁用，请联系管理员');
  }

  await syncTeacherRelations(localUser.id, relationKind, options.classes);
  return db.prepare('SELECT * FROM users WHERE id = ?').get(localUser.id) as DbUser;
}
