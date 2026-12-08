import { NextRequest, NextResponse } from 'next/server';
import { getOpenCacheStats } from '@/lib/open/cache';
import { getOpenEngineStatus } from '@/lib/open/engine';
import { buildOpenCorsHeaders, isOpenApiAuthRequired, openOptionsResponse } from '@/lib/open/http';

export const dynamic = 'force-dynamic';

export async function OPTIONS(req: NextRequest) {
  return openOptionsResponse(req);
}

export async function GET(req: NextRequest) {
  const corsHeaders = buildOpenCorsHeaders(req);
  const cache = getOpenCacheStats();
  const engine = getOpenEngineStatus();

  return NextResponse.json(
    {
      status: 'ok',
      authRequired: isOpenApiAuthRequired(),
      cacheCount: cache.count,
      totalCacheHits: cache.totalHits,
      activeJobs: engine.activeJobs,
      queuedWaiters: engine.queuedWaiters,
      maxConcurrent: engine.maxConcurrent,
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        ...corsHeaders,
        'Cache-Control': 'no-store',
      },
    }
  );
}
