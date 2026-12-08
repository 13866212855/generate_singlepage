import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/auth/rateLimit';
import { OpenRequestError, normalizeOpenRequest, startOrJoinOpenGeneration } from '@/lib/open/engine';
import { buildOpenCorsHeaders, openOptionsResponse, verifyOpenApiToken } from '@/lib/open/http';

export const dynamic = 'force-dynamic';

export async function OPTIONS(req: NextRequest) {
  return openOptionsResponse(req);
}

export async function GET(req: NextRequest) {
  const corsHeaders = buildOpenCorsHeaders(req);
  const auth = verifyOpenApiToken(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: 401, headers: corsHeaders });
  }

  const rate = checkRateLimit(req, 'open_html', 60, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: `请求过于频繁，请 ${rate.retryAfterSec} 秒后再试` },
      { status: 429, headers: corsHeaders }
    );
  }

  const sp = req.nextUrl.searchParams;
  try {
    const normalized = normalizeOpenRequest({
      topic: sp.get('topic') ?? undefined,
      subject: sp.get('subject') ?? undefined,
      grade: sp.get('grade') ?? undefined,
      questionContext: sp.get('questionContext') ?? undefined,
      difficultyPoints: sp.get('difficultyPoints') ?? undefined,
      objectives: sp.get('objectives') ?? undefined,
      preset: sp.get('preset') ?? undefined,
      includeQuiz: sp.get('includeQuiz') ?? undefined,
      includeStepAnimation: sp.get('includeStepAnimation') ?? undefined,
      allowCanvas3D: sp.get('allowCanvas3D') ?? undefined,
      refresh: sp.get('refresh') ?? undefined,
    });

    const { promise } = startOrJoinOpenGeneration(normalized);
    const result = await promise;

    return new NextResponse(result.html, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=60',
        'X-Open-Cache': result.cached ? 'HIT' : 'MISS',
        'X-Open-Cache-Key': result.cacheKey,
      },
    });
  } catch (err) {
    const status = err instanceof OpenRequestError ? err.status : 500;
    const message = err instanceof Error ? err.message : '生成失败';
    return NextResponse.json({ ok: false, error: message }, { status, headers: corsHeaders });
  }
}
