import { NextResponse } from 'next/server';
import { getPublicAuthConfig } from '@/lib/auth/config';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(getPublicAuthConfig(), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
