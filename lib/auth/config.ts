import crypto from 'node:crypto';

export type AuthMode = 'local' | 'platform';
export type StudentDirectLoginPolicy = 'warn' | 'deny' | 'allow';

let ephemeralDevSecret: string | null = null;

export function cleanEnvValue(raw: string | undefined): string {
  if (!raw) return '';
  let s = raw.trim();
  if (
    (s.startsWith('"') && s.endsWith('"') && s.length >= 2) ||
    (s.startsWith("'") && s.endsWith("'") && s.length >= 2)
  ) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

export function getAuthMode(): AuthMode {
  return cleanEnvValue(process.env.AUTH_MODE).toLowerCase() === 'platform' ? 'platform' : 'local';
}

export function getPlatformBaseUrl(): string {
  const val = cleanEnvValue(process.env.PLATFORM_BASE_URL) || 'http://adaptive-learning-backend:3000';
  return val.replace(/\/+$/, '');
}

export function getPlatformWebUrl(): string {
  const val = cleanEnvValue(process.env.PLATFORM_WEB_URL) || 'http://192.168.123.3:7669';
  return val.replace(/\/+$/, '');
}

export function isSsoEnabled(): boolean {
  return getAuthMode() === 'platform' && cleanEnvValue(process.env.PLATFORM_SSO_ENABLED).toLowerCase() === 'true';
}

export function getStudentDirectLoginPolicy(): StudentDirectLoginPolicy {
  const val = cleanEnvValue(process.env.PLATFORM_STUDENT_DIRECT_LOGIN).toLowerCase();
  if (val === 'deny' || val === 'allow' || val === 'warn') return val;
  return 'deny';
}

export function getPlatformTimeoutMs(): number {
  const raw = cleanEnvValue(process.env.PLATFORM_TIMEOUT_MS);
  const n = Number(raw || 6000);
  return Number.isFinite(n) && n >= 1000 ? n : 6000;
}

export function getJwtSecret(): string {
  const envSecret = cleanEnvValue(process.env.JWT_SECRET);
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('生产环境缺少安全的 JWT_SECRET 环境变量（需至少 16 位字符），拒绝签发或验证会话。');
  }
  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralDevSecret;
}

function isPrivateOrContainerUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    if (!host.includes('.')) return true; // docker service name or localhost
    if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local')) return true;
    if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return true;
    return false;
  } catch {
    return false;
  }
}

export interface PublicAuthConfig {
  mode: AuthMode;
  platformName: string;
  platformWebUrl: string;
  platformWebUrlConfigured: boolean;
  platformRegisterUrl: string;
  ssoEnabled: boolean;
  ssoEntryUrl: string;
  studentDirectLogin: StudentDirectLoginPolicy;
  registrationEnabled: boolean;
  memberManagement: boolean;
  allowedRoles: Array<'teacher' | 'admin'>;
  platformIsPrivateAddress?: boolean;
}

export function getPublicAuthConfig(): PublicAuthConfig {
  const mode = getAuthMode();
  const rawWebUrl = cleanEnvValue(process.env.PLATFORM_WEB_URL);
  const webUrl = getPlatformWebUrl();
  const baseUrl = getPlatformBaseUrl();
  const ssoEnabled = isSsoEnabled();
  return {
    mode,
    platformName: '个性化学习平台',
    platformWebUrl: webUrl,
    platformWebUrlConfigured: Boolean(rawWebUrl),
    platformRegisterUrl: webUrl,
    ssoEnabled,
    ssoEntryUrl: `${webUrl}/singlepage/`,
    studentDirectLogin: getStudentDirectLoginPolicy(),
    registrationEnabled: mode === 'local',
    memberManagement: mode === 'local',
    allowedRoles: ['teacher', 'admin'],
    platformIsPrivateAddress: mode === 'platform' ? isPrivateOrContainerUrl(baseUrl) : false,
  };
}
