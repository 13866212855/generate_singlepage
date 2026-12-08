import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { cleanEnvValue } from '@/lib/auth/config';

export function getConfiguredOpenApiKey(): string {
  return cleanEnvValue(process.env.OPEN_API_KEY);
}

export function isOpenApiAuthRequired(): boolean {
  return Boolean(getConfiguredOpenApiKey());
}

function safeEqualSecret(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function extractOpenApiToken(req: NextRequest): string {
  const authHeader = req.headers.get('authorization')?.trim() || '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  const xApiKey = req.headers.get('x-api-key')?.trim();
  if (xApiKey) {
    return xApiKey;
  }
  const queryToken = req.nextUrl.searchParams.get('token')?.trim();
  if (queryToken) {
    return queryToken;
  }
  return '';
}

export function verifyOpenApiToken(req: NextRequest): { ok: boolean; error?: string } {
  const configured = getConfiguredOpenApiKey();
  if (!configured) {
    return { ok: true };
  }
  const provided = extractOpenApiToken(req);
  if (!provided || !safeEqualSecret(provided, configured)) {
    return {
      ok: false,
      error: '开放接口访问令牌无效或缺失，请检查 OPEN_API_KEY / token 参数。',
    };
  }
  return { ok: true };
}

export function verifyOpenApiTokenValue(token: string | undefined): boolean {
  const configured = getConfiguredOpenApiKey();
  if (!configured) return true;
  if (!token) return false;
  return safeEqualSecret(token.trim(), configured);
}

export function buildOpenCorsHeaders(req?: NextRequest): Record<string, string> {
  const configured = cleanEnvValue(process.env.OPEN_API_CORS_ORIGINS);
  const requestOrigin = req?.headers.get('origin')?.trim() || '';

  let allowOrigin = '*';
  if (configured && configured !== '*') {
    const allowedList = configured
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (requestOrigin && allowedList.includes(requestOrigin)) {
      allowOrigin = requestOrigin;
    } else if (allowedList.length > 0) {
      allowOrigin = allowedList[0];
    }
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key',
    'Access-Control-Max-Age': '86400',
  };
}

export function openOptionsResponse(req: NextRequest): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: buildOpenCorsHeaders(req),
  });
}

export function resolveRequestOrigin(req: NextRequest): string {
  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  if (forwardedHost) {
    const proto = forwardedProto || 'http';
    return `${proto}://${forwardedHost}`.replace(/\/+$/, '');
  }
  const host = req.headers.get('host')?.trim();
  if (host) {
    const proto = forwardedProto || (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
    return `${proto}://${host}`.replace(/\/+$/, '');
  }
  const appUrl = cleanEnvValue(process.env.APP_URL);
  if (appUrl) return appUrl.replace(/\/+$/, '');
  return 'http://localhost:3000';
}
