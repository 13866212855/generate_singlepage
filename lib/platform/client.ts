import { getPlatformBaseUrl, getPlatformTimeoutMs } from '@/lib/auth/config';
import { PlatformError } from './errors';

export interface PlatformUserBasic {
  id: number;
  username: string;
  name: string;
  role: string;
  class_id?: number | null;
  grade?: string;
  grade_level?: string;
}

export interface PlatformClassItem {
  id: number;
  class_name: string;
  grade?: string;
  grade_level?: string;
}

export interface PlatformTeacherClassInfo {
  id: number;
  className: string;
  grade?: string;
  gradeLevel?: string;
}

// Circuit breaker state
const BREAKER_THRESHOLD = 3;
const BREAKER_COOLDOWN_MS = 30_000;
let consecutiveFailures = 0;
let breakerOpenUntil = 0;
let lastCheckAt: string | null = null;
let lastCheckOk: boolean | null = null;
let lastCheckError: string | null = null;

// Public classes cache
const CLASS_CACHE_TTL_MS = 10 * 60 * 1000;
let cachedClasses: PlatformClassItem[] | null = null;
let cachedClassesAt = 0;

const TOKEN_FORMAT_RE = /^[\x21-\x7e]{1,4096}$/;

export function validateCredentialFormat(token: string): string {
  const t = (token || '').trim();
  if (!t || !TOKEN_FORMAT_RE.test(t)) {
    throw new PlatformError(401, 'INVALID_TOKEN', '认证令牌格式无效');
  }
  return t;
}

function assertBreakerClosed(ignoreBreaker = false): void {
  if (ignoreBreaker) return;
  if (Date.now() < breakerOpenUntil) {
    throw new PlatformError(0, 'CIRCUIT_OPEN', '平台连接熔断中，请稍后重试');
  }
}

function recordSuccess(): void {
  consecutiveFailures = 0;
  breakerOpenUntil = 0;
  lastCheckAt = new Date().toISOString();
  lastCheckOk = true;
  lastCheckError = null;
}

function recordNetworkFailure(reason: string): void {
  consecutiveFailures += 1;
  lastCheckAt = new Date().toISOString();
  lastCheckOk = false;
  lastCheckError = reason;
  if (consecutiveFailures >= BREAKER_THRESHOLD) {
    breakerOpenUntil = Date.now() + BREAKER_COOLDOWN_MS;
  }
}

export function getPlatformStatusSnapshot() {
  return {
    breakerOpen: Date.now() < breakerOpenUntil,
    breakerOpenUntil: Date.now() < breakerOpenUntil ? new Date(breakerOpenUntil).toISOString() : null,
    consecutiveFailures,
    lastCheckAt,
    lastCheckOk,
    lastCheckError,
  };
}

export function resetPlatformClientForTest(): void {
  consecutiveFailures = 0;
  breakerOpenUntil = 0;
  lastCheckAt = null;
  lastCheckOk = null;
  lastCheckError = null;
  cachedClasses = null;
  cachedClassesAt = 0;
}

async function platformFetchJson<T>(
  path: string,
  options: RequestInit & { ignoreBreaker?: boolean } = {},
  expectShape: (data: unknown) => data is T
): Promise<T> {
  const { ignoreBreaker = false, headers: customHeaders, ...fetchOpts } = options;
  assertBreakerClosed(ignoreBreaker);

  const url = `${getPlatformBaseUrl()}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), getPlatformTimeoutMs());

  let res: Response;
  try {
    res = await fetch(url, {
      ...fetchOpts,
      headers: {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': 'true',
        ...(customHeaders || {}),
      },
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const msg = isAbort ? '连接平台超时' : '无法连接到个性化学习平台';
    recordNetworkFailure(msg);
    throw new PlatformError(0, isAbort ? 'TIMEOUT' : 'NETWORK_ERROR', msg);
  }
  clearTimeout(timer);

  // HTTP response received -> network is reachable
  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    recordNetworkFailure('读取平台响应失败');
    throw new PlatformError(0, 'NETWORK_ERROR', '读取平台响应失败');
  }

  let parsed: unknown;
  try {
    parsed = rawText ? JSON.parse(rawText) : null;
  } catch {
    // Non-JSON response (e.g. HTML 502 or HTML 200) -> 502 BAD_RESPONSE
    if (res.status >= 500) {
      recordNetworkFailure(`HTTP ${res.status} 非 JSON 响应`);
    }
    throw new PlatformError(502, 'BAD_RESPONSE', `平台返回了非 JSON 响应（HTTP ${res.status}）`);
  }

  if (!res.ok) {
    if (res.status >= 500) {
      recordNetworkFailure(`HTTP ${res.status}`);
    } else {
      recordSuccess();
    }
    const errObj = (parsed && typeof parsed === 'object' && 'error' in parsed
      ? (parsed as { error?: { code?: string; message?: string; [k: string]: unknown } }).error
      : null) || null;
    throw new PlatformError(
      res.status,
      errObj?.code || `HTTP_${res.status}`,
      errObj?.message || `平台请求失败（HTTP ${res.status}）`,
      errObj || undefined
    );
  }

  recordSuccess();

  if (!expectShape(parsed)) {
    throw new PlatformError(502, 'BAD_RESPONSE', '平台返回数据结构不符合预期');
  }
  return parsed;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function isValidUserBasic(v: unknown): v is PlatformUserBasic {
  return (
    isObject(v) &&
    typeof v.id === 'number' &&
    typeof v.username === 'string' &&
    typeof v.name === 'string' &&
    typeof v.role === 'string'
  );
}

export async function platformLogin(
  username: string,
  password: string
): Promise<{ token: string; user: PlatformUserBasic }> {
  return platformFetchJson(
    '/api/auth/login',
    {
      method: 'POST',
      headers: {
        'X-Client-Real-IP': 'generate-singlepage-direct-login',
      },
      body: JSON.stringify({ username, password }),
    },
    (d): d is { token: string; user: PlatformUserBasic } =>
      isObject(d) && typeof d.token === 'string' && isValidUserBasic(d.user)
  );
}

export async function platformGetMe(rawToken: string): Promise<{ user: PlatformUserBasic }> {
  const token = validateCredentialFormat(rawToken);
  return platformFetchJson(
    '/api/auth/me',
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    (d): d is { user: PlatformUserBasic } => isObject(d) && isValidUserBasic(d.user)
  );
}

export async function platformGetTeacherClassInfo(
  rawToken: string
): Promise<PlatformTeacherClassInfo[]> {
  const token = validateCredentialFormat(rawToken);
  try {
    const res = await platformFetchJson(
      '/api/parent/teacher/class-info',
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      },
      (d): d is { classInfo: Record<string, unknown> | null } =>
        isObject(d) && (d.classInfo === null || (isObject(d.classInfo) && typeof d.classInfo.id === 'number'))
    );
    const c = res.classInfo;
    if (!c) return [];
    const rawName =
      typeof c.className === 'string'
        ? c.className
        : typeof c.class_name === 'string'
        ? c.class_name
        : `班级${c.id}`;
    return [
      {
        id: c.id as number,
        className: rawName,
        grade: typeof c.grade === 'string' ? c.grade : undefined,
        gradeLevel:
          typeof c.gradeLevel === 'string'
            ? c.gradeLevel
            : typeof c.grade_level === 'string'
            ? c.grade_level
            : undefined,
      },
    ];
  } catch (err) {
    if (err instanceof PlatformError && (err.code === 'NO_CLASS' || err.code === 'CLASS_NOT_FOUND')) {
      return [];
    }
    throw err;
  }
}

export async function platformGetSubjectTeacherInfo(
  rawToken: string
): Promise<PlatformTeacherClassInfo[]> {
  const token = validateCredentialFormat(rawToken);
  try {
    const res = await platformFetchJson(
      '/api/parent/subject-teacher/info',
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      },
      (d): d is { classes: Array<Record<string, unknown>> | null } =>
        isObject(d) && (d.classes === null || Array.isArray(d.classes))
    );

    if (!Array.isArray(res.classes)) return [];

    return res.classes
      .filter((c) => isObject(c) && typeof c.id === 'number')
      .map((c) => ({
        id: c.id as number,
        className:
          typeof c.className === 'string'
            ? c.className
            : typeof c.class_name === 'string'
            ? c.class_name
            : `班级${c.id}`,
        grade: typeof c.grade === 'string' ? c.grade : undefined,
        gradeLevel:
          typeof c.gradeLevel === 'string'
            ? c.gradeLevel
            : typeof c.grade_level === 'string'
            ? c.grade_level
            : undefined,
      }));
  } catch (err) {
    if (err instanceof PlatformError && (err.code === 'NO_CLASS' || err.code === 'CLASS_NOT_FOUND')) {
      return [];
    }
    throw err;
  }
}

export async function platformGetPublicClasses(options: {
  forceRefresh?: boolean;
  fallbackToCache?: boolean;
} = {}): Promise<PlatformClassItem[]> {
  const { forceRefresh = false, fallbackToCache = true } = options;
  const isFresh = cachedClasses !== null && Date.now() - cachedClassesAt < CLASS_CACHE_TTL_MS;
  if (!forceRefresh && isFresh && cachedClasses) {
    return cachedClasses;
  }

  try {
    const res = await platformFetchJson(
      '/api/auth/public/classes',
      { method: 'GET' },
      (d): d is { classes: PlatformClassItem[] } =>
        isObject(d) &&
        Array.isArray(d.classes) &&
        d.classes.every(
          (c) => isObject(c) && typeof c.id === 'number' && typeof c.class_name === 'string'
        )
    );
    cachedClasses = res.classes;
    cachedClassesAt = Date.now();
    return res.classes;
  } catch (err) {
    if (fallbackToCache && cachedClasses !== null) {
      return cachedClasses;
    }
    throw err;
  }
}

export async function resolvePlatformClassName(
  classId: number,
  fallbackName?: string,
  fallbackGradeLevel?: string
): Promise<{ name: string; gradeLevel: string | null }> {
  let list: PlatformClassItem[] = [];
  try {
    list = await platformGetPublicClasses({ fallbackToCache: true });
    if (!list.some((c) => c.id === classId)) {
      list = await platformGetPublicClasses({ forceRefresh: true, fallbackToCache: true });
    }
  } catch {
    list = cachedClasses || [];
  }

  const hit = list.find((c) => c.id === classId);
  const rawName = hit?.class_name || fallbackName || `班级${classId}`;
  const gradeLevel = hit?.grade_level || fallbackGradeLevel || null;
  const fullName =
    gradeLevel && !rawName.startsWith(gradeLevel) ? `${gradeLevel}${rawName}` : rawName;
  return { name: fullName, gradeLevel };
}

export async function platformChangePassword(
  rawToken: string,
  oldPassword: string,
  newPassword: string
): Promise<void> {
  const token = validateCredentialFormat(rawToken);
  await platformFetchJson(
    '/api/auth/profile/password',
    {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ oldPassword, newPassword }),
    },
    (d): d is { message?: string } => isObject(d)
  );
}

export async function platformHealthCheck(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const start = Date.now();
  try {
    await platformFetchJson(
      '/health',
      { method: 'GET', ignoreBreaker: true },
      (d): d is { status: string } => isObject(d) && typeof d.status === 'string'
    );
    return { ok: true, latencyMs: Date.now() - start };
  } catch (err) {
    // Unified nginx/ngrok reverse proxies often forward /api/* to backend while /health falls back to frontend HTML
    if (err instanceof PlatformError && (err.code === 'BAD_RESPONSE' || err.status === 404)) {
      try {
        await platformFetchJson(
          '/api/auth/public/classes',
          { method: 'GET', ignoreBreaker: true },
          (d): d is { classes: unknown[] } => isObject(d) && Array.isArray(d.classes)
        );
        return { ok: true, latencyMs: Date.now() - start };
      } catch (fallbackErr) {
        const fallbackMsg = fallbackErr instanceof Error ? fallbackErr.message : '平台健康检查失败';
        return { ok: false, latencyMs: Date.now() - start, error: fallbackMsg };
      }
    }
    const msg = err instanceof Error ? err.message : '平台健康检查失败';
    return { ok: false, latencyMs: Date.now() - start, error: msg };
  }
}
