import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/auth/rateLimit';
import {
  OpenRequestError,
  getImmediateCacheHit,
  normalizeOpenRequest,
  startOrJoinOpenGeneration,
  type OpenExplainInput,
  type OpenJobEvent,
} from '@/lib/open/engine';
import { buildOpenCorsHeaders, openOptionsResponse, verifyOpenApiToken } from '@/lib/open/http';

export const dynamic = 'force-dynamic';

export async function OPTIONS(req: NextRequest) {
  return openOptionsResponse(req);
}

function parseQueryInput(req: NextRequest): { input: OpenExplainInput; stream: boolean; format: 'json' | 'html' } {
  const sp = req.nextUrl.searchParams;
  const input: OpenExplainInput = {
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
  };
  const streamParam = sp.get('stream')?.toLowerCase();
  const formatParam = sp.get('format')?.toLowerCase() === 'html' ? 'html' : 'json';
  const stream = streamParam === 'false' || streamParam === '0' || formatParam === 'html' ? false : true;
  return { input, stream, format: formatParam };
}

async function handleExplain(
  req: NextRequest,
  input: OpenExplainInput,
  streamMode: boolean,
  format: 'json' | 'html'
) {
  const corsHeaders = buildOpenCorsHeaders(req);
  const auth = verifyOpenApiToken(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: 401, headers: corsHeaders });
  }

  const rate = checkRateLimit(req, 'open_explain', 40, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: `请求过于频繁，请 ${rate.retryAfterSec} 秒后再试` },
      { status: 429, headers: corsHeaders }
    );
  }

  try {
    const normalized = normalizeOpenRequest(input);

    if (!streamMode) {
      const { promise } = startOrJoinOpenGeneration(normalized);
      const result = await promise;
      if (format === 'html') {
        return new NextResponse(result.html, {
          status: 200,
          headers: {
            ...corsHeaders,
            'Content-Type': 'text/html; charset=utf-8',
            'X-Open-Cache': result.cached ? 'HIT' : 'MISS',
            'X-Open-Cache-Key': result.cacheKey,
          },
        });
      }
      return NextResponse.json(
        {
          ok: true,
          cached: result.cached,
          cacheKey: result.cacheKey,
          title: result.title,
          topic: result.topic,
          subject: result.subject,
          grade: result.grade,
          preset: result.preset,
          html: result.html,
          meta: {
            charCount: result.charCount,
            durationMs: result.durationMs,
            model: result.model,
            wasTruncated: result.wasTruncated,
          },
        },
        { status: 200, headers: corsHeaders }
      );
    }

    // SSE stream mode
    const immediateHit = getImmediateCacheHit(normalized);
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      start(controller) {
        let closed = false;
        let unsubscribe = () => {};

        const safeClose = () => {
          if (closed) return;
          closed = true;
          unsubscribe();
          try {
            controller.close();
          } catch {
            // Already closed
          }
        };

        const send = (payload: OpenJobEvent) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
          } catch {
            safeClose();
          }
        };

        req.signal.addEventListener('abort', safeClose, { once: true });

        if (immediateHit) {
          send({
            type: 'hit',
            title: immediateHit.title,
            html: immediateHit.html,
            charCount: immediateHit.charCount,
            cacheKey: immediateHit.cacheKey,
          });
          send({ type: 'done', result: immediateHit });
          safeClose();
          return;
        }

        const joined = startOrJoinOpenGeneration(normalized, (evt) => {
          send(evt);
          if (evt.type === 'done' || evt.type === 'error') {
            safeClose();
          }
        });
        unsubscribe = joined.unsubscribe;
        joined.promise.catch(() => {
          // Error event already sent via job emitter
          safeClose();
        });
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (err) {
    const status = err instanceof OpenRequestError ? err.status : 500;
    const message = err instanceof Error ? err.message : '开放生成请求失败';
    return NextResponse.json({ ok: false, error: message }, { status, headers: corsHeaders });
  }
}

export async function GET(req: NextRequest) {
  const { input, stream, format } = parseQueryInput(req);
  return handleExplain(req, input, stream, format);
}

export async function POST(req: NextRequest) {
  const corsHeaders = buildOpenCorsHeaders(req);
  let body: (OpenExplainInput & { stream?: unknown; format?: unknown }) | null = null;
  try {
    body = (await req.json()) as OpenExplainInput & { stream?: unknown; format?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: '请求体必须为合法 JSON' }, { status: 400, headers: corsHeaders });
  }

  const format = body?.format === 'html' ? 'html' : 'json';
  const streamMode =
    format === 'html'
      ? false
      : body?.stream === false || body?.stream === 'false' || body?.stream === 0
      ? false
      : true;

  return handleExplain(req, body || {}, streamMode, format);
}
