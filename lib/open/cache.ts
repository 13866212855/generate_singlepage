import { getDb } from '@/lib/db';

export interface CachedOpenDemo {
  cacheKey: string;
  topic: string;
  subject: string;
  grade: string;
  preset: string;
  title: string;
  html: string;
  charCount: number;
  hitCount: number;
  model: string;
  createdAt: string;
  lastHitAt: string;
}

interface DbCacheRow {
  cache_key: string;
  topic: string;
  subject: string;
  grade: string;
  preset: string;
  title: string;
  html: string;
  char_count: number;
  hit_count: number;
  model: string;
  created_at: string;
  last_hit_at: string;
}

function getMaxCacheEntries(): number {
  const raw = Number(process.env.OPEN_CACHE_MAX_ENTRIES || 500);
  return Number.isFinite(raw) && raw >= 20 ? Math.min(5000, Math.floor(raw)) : 500;
}

export function getCachedOpenDemo(cacheKey: string): CachedOpenDemo | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM open_demo_cache WHERE cache_key = ? LIMIT 1')
    .get(cacheKey) as DbCacheRow | undefined;

  if (!row) return null;

  const now = new Date().toISOString();
  db.prepare(
    'UPDATE open_demo_cache SET hit_count = hit_count + 1, last_hit_at = ? WHERE cache_key = ?'
  ).run(now, cacheKey);

  return {
    cacheKey: row.cache_key,
    topic: row.topic,
    subject: row.subject,
    grade: row.grade,
    preset: row.preset,
    title: row.title,
    html: row.html,
    charCount: row.char_count,
    hitCount: row.hit_count + 1,
    model: row.model,
    createdAt: row.created_at,
    lastHitAt: now,
  };
}

export function saveCachedOpenDemo(entry: {
  cacheKey: string;
  topic: string;
  subject: string;
  grade: string;
  preset: string;
  title: string;
  html: string;
  model: string;
}): void {
  const db = getDb();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO open_demo_cache (
      cache_key, topic, subject, grade, preset, title, html, char_count, hit_count, model, created_at, last_hit_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
    ON CONFLICT(cache_key) DO UPDATE SET
      topic = excluded.topic,
      subject = excluded.subject,
      grade = excluded.grade,
      preset = excluded.preset,
      title = excluded.title,
      html = excluded.html,
      char_count = excluded.char_count,
      model = excluded.model,
      last_hit_at = excluded.last_hit_at`
  ).run(
    entry.cacheKey,
    entry.topic,
    entry.subject,
    entry.grade,
    entry.preset,
    entry.title,
    entry.html,
    entry.html.length,
    entry.model,
    now,
    now
  );

  // Soft-prune oldest entries beyond cap so local disk stays bounded
  const maxEntries = getMaxCacheEntries();
  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM open_demo_cache')
    .get() as { cnt: number };

  if (countRow.cnt > maxEntries) {
    const excess = countRow.cnt - maxEntries;
    db.prepare(
      `DELETE FROM open_demo_cache
       WHERE cache_key IN (
         SELECT cache_key FROM open_demo_cache
         ORDER BY last_hit_at ASC
         LIMIT ?
       )`
    ).run(excess);
  }
}

export function getOpenCacheStats(): { count: number; totalHits: number } {
  const db = getDb();
  const row = db
    .prepare('SELECT COUNT(*) as cnt, COALESCE(SUM(hit_count), 0) as hits FROM open_demo_cache')
    .get() as { cnt: number; hits: number };
  return { count: row.cnt, totalHits: row.hits };
}
