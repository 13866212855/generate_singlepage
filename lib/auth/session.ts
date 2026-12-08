import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { DbUser, getDb } from '@/lib/db';
import { getAuthMode, getJwtSecret } from './config';

export const SESSION_COOKIE_NAME = 'kd_token';
const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface PortalJwtPayload {
  sub: string;
  username: string;
  role: 'admin' | 'teacher' | 'student';
  pid?: number;
  iat?: number;
  exp?: number;
}

export interface SafeUser {
  id: string;
  username: string;
  name: string;
  role: 'admin' | 'teacher' | 'student';
  isDisabled: boolean;
  mustChangePassword: boolean;
  platformUserId: number | null;
  platformUsername: string | null;
  platformRole: string | null;
  createdAt: string;
}

export function toSafeUser(u: DbUser): SafeUser {
  return {
    id: u.id,
    username: u.username,
    name: u.name,
    role: u.role,
    isDisabled: u.is_disabled === 1,
    mustChangePassword: u.must_change_password === 1,
    platformUserId: u.platform_user_id,
    platformUsername: u.platform_username,
    platformRole: u.platform_role,
    createdAt: u.created_at,
  };
}

export function signPortalToken(payload: {
  sub: string;
  username: string;
  role: 'admin' | 'teacher' | 'student';
  pid?: number;
}): string {
  const cleanPayload: PortalJwtPayload = {
    sub: payload.sub,
    username: payload.username,
    role: payload.role,
  };
  if (typeof payload.pid === 'number') {
    cleanPayload.pid = payload.pid;
  }
  return jwt.sign(cleanPayload, getJwtSecret(), { expiresIn: TOKEN_TTL_SECONDS });
}

export function verifyPortalToken(token: string): PortalJwtPayload | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded || typeof decoded !== 'object' || typeof decoded.sub !== 'string') {
      return null;
    }
    return decoded as PortalJwtPayload;
  } catch {
    return null;
  }
}

function isHttpsRequest(req?: NextRequest): boolean {
  const cookieSecureEnv = process.env.COOKIE_SECURE?.trim().replace(/^["']|["']$/g, '').toLowerCase();
  if (cookieSecureEnv === 'true') return true;
  if (cookieSecureEnv === 'false') return false;
  if (!req) return false;
  const fwdProto = req.headers.get('x-forwarded-proto');
  if (fwdProto) {
    const first = fwdProto.split(',')[0]?.trim().toLowerCase();
    if (first === 'https') return true;
  }
  if (req.headers.get('x-forwarded-ssl')?.trim().toLowerCase() === 'on') return true;
  const origin = req.headers.get('origin') || '';
  if (origin.startsWith('https://')) return true;
  const referer = req.headers.get('referer') || '';
  if (referer.startsWith('https://')) return true;
  try {
    if (req.nextUrl.protocol === 'https:') return true;
  } catch {
    // Ignore
  }
  if (origin.startsWith('http://') || referer.startsWith('http://')) {
    return false;
  }
  const host = (req.headers.get('host') || '').toLowerCase();
  if (host.startsWith('127.0.0.1') || host.startsWith('localhost')) {
    return false;
  }
  const appUrl = process.env.APP_URL?.trim() || '';
  if (appUrl.startsWith('https://')) return true;
  return false;
}

export function attachSessionCookie(res: NextResponse, token: string, req?: NextRequest): void {
  const https = isHttpsRequest(req);
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    path: '/',
    maxAge: TOKEN_TTL_SECONDS,
    sameSite: https ? 'none' : 'lax',
    secure: https,
  });
}

export function clearSessionCookie(res: NextResponse, req?: NextRequest): void {
  const https = isHttpsRequest(req);
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    path: '/',
    maxAge: 0,
    sameSite: https ? 'none' : 'lax',
    secure: https,
  });
}

export async function getAuthenticatedUser(req?: NextRequest): Promise<DbUser | null> {
  let token = '';
  if (req) {
    const authHeader = req.headers.get('authorization') || '';
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }
    if (!token) {
      token = req.cookies.get(SESSION_COOKIE_NAME)?.value || '';
    }
  } else {
    const cookieStore = await cookies();
    token = cookieStore.get(SESSION_COOKIE_NAME)?.value || '';
  }

  if (!token) return null;

  const decoded = verifyPortalToken(token);
  if (!decoded) return null;

  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(decoded.sub) as DbUser | undefined;
  if (!user) return null;
  if (user.is_disabled === 1) return null;

  // Enforce role restriction (only teacher & local admin allowed)
  if (user.role !== 'admin' && user.role !== 'teacher') {
    return null;
  }

  // In platform mode, non-admin users must have valid platform binding & matching pid
  if (getAuthMode() === 'platform' && user.role !== 'admin') {
    if (user.platform_status === 'deleted') return null;
    if (!user.platform_user_id || decoded.pid !== user.platform_user_id) {
      return null;
    }
  }

  return user;
}
