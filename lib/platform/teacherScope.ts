import { getDb } from '@/lib/db';

export function getTeacherClassIds(teacherId: string): string[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id FROM classes
       WHERE teacher_id = ?
          OR id IN (SELECT class_id FROM class_teachers WHERE teacher_id = ?)`
    )
    .all(teacherId, teacherId) as Array<{ id: string }>;
  return rows.map((r) => r.id);
}

export function ownsClass(teacherId: string, classId: string): boolean {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id FROM classes
       WHERE id = ?
         AND (teacher_id = ? OR id IN (SELECT class_id FROM class_teachers WHERE teacher_id = ?))
       LIMIT 1`
    )
    .get(classId, teacherId, teacherId);
  return Boolean(row);
}

export function ownsStudent(teacherId: string, studentId: string): boolean {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id FROM users
       WHERE id = ? AND role = 'student'
         AND (
           teacher_id = ?
           OR class_id IN (
             SELECT id FROM classes
             WHERE teacher_id = ?
                OR id IN (SELECT class_id FROM class_teachers WHERE teacher_id = ?)
           )
         )
       LIMIT 1`
    )
    .get(studentId, teacherId, teacherId, teacherId);
  return Boolean(row);
}
