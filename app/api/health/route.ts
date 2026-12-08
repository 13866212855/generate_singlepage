import { NextResponse } from 'next/server';
import { getAuthMode } from '@/lib/auth/config';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      authMode: getAuthMode(),
      timestamp: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
