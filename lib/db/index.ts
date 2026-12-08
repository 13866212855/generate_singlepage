import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { getAuthMode } from '@/lib/auth/config';

export interface DbUser {
  id: string;
  username: string;
  password_hash: string;
  name: string;
  role: 'admin' | 'teacher' | 'student';
  is_disabled: number;
  must_change_password: number;
  teacher_id: string | null;
  class_id: string | null;
  created_at: string;
  updated_at: string;
  platform_user_id: number | null;
  platform_username: string | null;
  platform_role: string | null;
  platform_status: string | null;
  platform_synced_at: string | null;
  platform_class_id: number | null;
}

export interface DbClass {
  id: string;
  name: string;
  grade_level: string | null;
  teacher_id: string | null;
  platform_class_id: number | null;
  platform_synced_at: string | null;
  created_at: string;
}

export interface DbTeachingDemo {
  id: string;
  owner_id: string;
  title: string;
  subject: string;
  grade: string;
  html: string;
  created_at: string;
  updated_at: string;
}

declare global {
  var __kdDbInstance: Database.Database | undefined;
  var __kdDbPath: string | undefined;
}

function resolveDbPath(): string {
  const dir = process.env.DATA_DIR?.trim()
    ? path.resolve(process.env.DATA_DIR.trim())
    : path.join(process.cwd(), 'data');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'app.db');
}

function hasColumn(db: Database.Database, table: string, column: string): boolean {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return rows.some((r) => r.name === column);
}

function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      is_disabled INTEGER NOT NULL DEFAULT 0,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      teacher_id TEXT,
      class_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      grade_level TEXT,
      teacher_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS class_teachers (
      class_id TEXT NOT NULL,
      teacher_id TEXT NOT NULL,
      relation TEXT NOT NULL,
      PRIMARY KEY (class_id, teacher_id)
    );

    CREATE TABLE IF NOT EXISTS teaching_demos (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      title TEXT NOT NULL,
      subject TEXT NOT NULL,
      grade TEXT NOT NULL,
      html TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_logs (
      id TEXT PRIMARY KEY,
      admin_id TEXT NOT NULL,
      action TEXT NOT NULL,
      detail TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS open_demo_cache (
      cache_key TEXT PRIMARY KEY,
      topic TEXT NOT NULL,
      subject TEXT NOT NULL,
      grade TEXT NOT NULL,
      preset TEXT NOT NULL,
      title TEXT NOT NULL,
      html TEXT NOT NULL,
      char_count INTEGER NOT NULL,
      hit_count INTEGER NOT NULL DEFAULT 0,
      model TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_hit_at TEXT NOT NULL
    );
  `);

  // Non-destructive mirror columns on users
  const userAlterCols: Array<[string, string]> = [
    ['platform_user_id', 'INTEGER'],
    ['platform_username', 'TEXT'],
    ['platform_role', 'TEXT'],
    ['platform_status', "TEXT DEFAULT 'ok'"],
    ['platform_synced_at', 'TEXT'],
    ['platform_class_id', 'INTEGER'],
  ];
  for (const [col, def] of userAlterCols) {
    if (!hasColumn(db, 'users', col)) {
      db.exec(`ALTER TABLE users ADD COLUMN ${col} ${def};`);
    }
  }

  // Non-destructive mirror columns on classes
  const classAlterCols: Array<[string, string]> = [
    ['platform_class_id', 'INTEGER'],
    ['platform_synced_at', 'TEXT'],
  ];
  for (const [col, def] of classAlterCols) {
    if (!hasColumn(db, 'classes', col)) {
      db.exec(`ALTER TABLE classes ADD COLUMN ${col} ${def};`);
    }
  }

  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_platform_user_id
      ON users(platform_user_id) WHERE platform_user_id IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_classes_platform_class_id
      ON classes(platform_class_id) WHERE platform_class_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_demos_owner_id ON teaching_demos(owner_id);
    CREATE INDEX IF NOT EXISTS idx_open_demo_cache_last_hit ON open_demo_cache(last_hit_at);
  `);

  seedInitialData(db);
}

function seedInitialData(db: Database.Database): void {
  const now = new Date().toISOString();

  // Super Admin stays local in both local and platform modes
  const existingAdmin = db
    .prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1")
    .get() as { id: string } | undefined;

  if (!existingAdmin) {
    const initPwd = process.env.INIT_ADMIN_PASSWORD?.trim() || 'Admin@123456';
    const hash = bcrypt.hashSync(initPwd, 10);
    db.prepare(
      `INSERT INTO users (
        id, username, password_hash, name, role, is_disabled, must_change_password,
        created_at, updated_at, platform_status
      ) VALUES (?, ?, ?, ?, 'admin', 0, 1, ?, ?, 'ok')`
    ).run('admin-local-1', 'admin', hash, '系统管理员', now, now);
  }

  // Skip demo teacher/class seeding in platform mode
  if (getAuthMode() === 'platform') {
    return;
  }

  // In local mode, seed one default class if none exist
  const clsCount = (db.prepare('SELECT COUNT(*) as cnt FROM classes').get() as { cnt: number }).cnt;
  if (clsCount === 0) {
    db.prepare(
      `INSERT INTO classes (id, name, grade_level, teacher_id, created_at)
       VALUES (?, ?, ?, NULL, ?)`
    ).run('cls-default-1', '教研示范班', '高中', now);
  }
}

export function getDb(): Database.Database {
  const dbPath = resolveDbPath();
  if (globalThis.__kdDbInstance && globalThis.__kdDbPath === dbPath) {
    return globalThis.__kdDbInstance;
  }
  if (globalThis.__kdDbInstance) {
    try {
      globalThis.__kdDbInstance.close();
    } catch {
      // Ignore
    }
  }
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  initSchema(db);
  globalThis.__kdDbInstance = db;
  globalThis.__kdDbPath = dbPath;
  return db;
}

export function resetDbForTest(): void {
  if (globalThis.__kdDbInstance) {
    try {
      globalThis.__kdDbInstance.close();
    } catch {
      // Ignore
    }
    globalThis.__kdDbInstance = undefined;
    globalThis.__kdDbPath = undefined;
  }
}
