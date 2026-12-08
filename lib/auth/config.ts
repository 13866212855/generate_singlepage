import crypto from 'node:crypto';

export type AuthMode = 'local' | 'platform';
export type StudentDirectLoginPolicy = 'warn' | 'deny' | 'allow';

let ephemeralDevSecret: string | null = null;

export function getAuthMode(): AuthMode {
  return process.env.AUTH_MODE === 'platform' ? 'platform' : 'local';
}

export function getPlatformBaseUrl(): string {
  return (process.env.PLATFORM_BASE_URL || 'http://adaptive-learning-backend:3000')
    .trim()
    .replace(/\/+$/, '');
}

export function getPlatformWebUrl(): string {
  return (process.env.PLATFORM_WEB_URL || 'http://192.168.123.3:7669')
    .trim()
    .replace(/\/+$/, '');
}

export function isSsoEnabled(): boolean {
  return getAuthMode() === 'platform' && process.env.PLATFORM_SSO_ENABLED === 'true';
}

export function getStudentDirectLoginPolicy(): StudentDirectLoginPolicy {
  const val = process.env.PLATFORM_STUDENT_DIRECT_LOGIN;
  if (val === 'deny' || val === 'allow' || val === 'warn') return val;
  return 'deny';
}

export function getPlatformTimeoutMs(): number {
  const n = Number(process.env.PLATFORM_TIMEOUT_MS || 6000);
  return Number.isFinite(n) && n >= 1000 ? n : 6000;
}

export function getJwtSecret(): string {
  const envSecret = process.env.JWT_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('生产环境缺少安全的 JWT_SECRET 环境变量，拒绝签发或验证会话。');
  }
  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralDevSecret;
}

export interface PublicAuthConfig {
  mode: AuthMode;
  platformName: string;
  platformWebUrl: string;
  platformRegisterUrl: string;
  ssoEnabled: boolean;
  ssoEntryUrl: string;
  studentDirectLogin: StudentDirectLoginPolicy;
  registrationEnabled: boolean;
  memberManagement: boolean;
  allowedRoles: Array<'teacher' | 'admin'>;
}

export function getPublicAuthConfig(): PublicAuthConfig {
  const mode = getAuthMode();
  const webUrl = getPlatformWebUrl();
  const ssoEnabled = isSsoEnabled();
  return {
    mode,
    platformName: '个性化学习平台',
    platformWebUrl: webUrl,
    platformRegisterUrl: `${webUrl}/register`,
    ssoEnabled,
    ssoEntryUrl: `${webUrl}/singlepage/`,
    studentDirectLogin: getStudentDirectLoginPolicy(),
    registrationEnabled: mode === 'local',
    memberManagement: mode === 'local',
    allowedRoles: ['teacher', 'admin'],
  };
}
