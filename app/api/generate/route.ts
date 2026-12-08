import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/session';

interface ChatMessageInput {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface GenerateRequestBody {
  systemInstruction?: string;
  messages?: ChatMessageInput[];
  baseUrl?: string;
  apiKey?: string;
  model?: string;
}

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

function translateUpstreamError(status: number, rawMessage: string): string {
  const msg = (rawMessage || '').toLowerCase();
  if (status === 401 || status === 403 || msg.includes('invalid_api_key') || msg.includes('incorrect api key')) {
    return 'API Key 无效或权限不足（401/403），请检查「模型设置」中的 API Key。';
  }
  if (status === 404 || msg.includes('model_not_found') || msg.includes('does not exist')) {
    return `模型不存在或接口地址有误（404）：${rawMessage}`;
  }
  if (status === 429 || msg.includes('rate_limit') || msg.includes('quota') || msg.includes('insufficient_quota')) {
    return '请求过于频繁或额度已满（429），请稍候再试。';
  }
  if (msg.includes('content_filter') || msg.includes('safety')) {
    return '内容触发安全审核策略，请微调知识点表述后重试。';
  }
  return rawMessage || `上游模型请求失败（HTTP ${status}）`;
}

/**
 * Extracts complete `data: {...}` JSON objects even when upstream concatenates
 * `data: {...}data: {...}` without newline separators.
 */
function drainSseBuffer(buffer: string): {
  events: Array<{ done?: boolean; data?: Record<string, unknown> }>;
  rest: string;
} {
  const events: Array<{ done?: boolean; data?: Record<string, unknown> }> = [];
  let cursor = 0;

  while (cursor < buffer.length) {
    const dataIdx = buffer.indexOf('data:', cursor);
    if (dataIdx === -1) {
      return { events, rest: '' };
    }

    let pos = dataIdx + 5;
    while (pos < buffer.length && (buffer[pos] === ' ' || buffer[pos] === '\t')) {
      pos++;
    }

    if (pos >= buffer.length) {
      return { events, rest: buffer.slice(dataIdx) };
    }

    if (buffer.startsWith('[DONE]', pos)) {
      events.push({ done: true });
      cursor = pos + 6;
      continue;
    }

    if (buffer[pos] !== '{') {
      // Skip non-JSON line (e.g. SSE comment or malformed fragment)
      const nl = buffer.indexOf('\n', pos);
      if (nl === -1) {
        return { events, rest: buffer.slice(dataIdx) };
      }
      cursor = nl + 1;
      continue;
    }

    // Scan balanced JSON object
    let depth = 0;
    let inString = false;
    let escaped = false;
    let endIdx = -1;

    for (let i = pos; i < buffer.length; i++) {
      const ch = buffer[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
      } else {
        if (ch === '"') {
          inString = true;
        } else if (ch === '{') {
          depth++;
        } else if (ch === '}') {
          depth--;
          if (depth === 0) {
            endIdx = i + 1;
            break;
          }
        }
      }
    }

    if (endIdx === -1) {
      // Incomplete JSON object; keep remaining buffer for next chunk
      return { events, rest: buffer.slice(dataIdx) };
    }

    const jsonStr = buffer.slice(pos, endIdx);
    try {
      const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
      events.push({ data: parsed });
    } catch {
      // Ignore malformed JSON chunk
    }
    cursor = endIdx;
  }

  return { events, rest: '' };
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: '请先登录后再使用生成功能' }, { status: 401 });
    }
    const body = (await req.json()) as GenerateRequestBody;

    const baseUrl = normalizeBaseUrl(
      body.baseUrl?.trim() || process.env.AGNES_API_BASE_URL || 'https://apihub.agnes-ai.com/v1'
    );
    const deprecatedKey = 'sk-vWM7RHG5n7bljBNi3GgHfygxqiKlUYrPWZLLSUByIGm4BiM9';
    const clientKey = body.apiKey?.trim() === deprecatedKey ? '' : body.apiKey?.trim();
    const apiKey = clientKey || process.env.AGNES_API_KEY?.trim() || '';
    const model = body.model?.trim() || process.env.AGNES_TEXT_MODEL?.trim() || 'agnes-2.5-flash';

    if (!apiKey) {
      return NextResponse.json(
        { error: '未配置模型 API Key，请在「模型设置」中填写或检查服务端环境变量。' },
        { status: 400 }
      );
    }

    const messages: ChatMessageInput[] = [];
    if (body.systemInstruction) {
      messages.push({ role: 'system', content: body.systemInstruction });
    }
    if (Array.isArray(body.messages)) {
      for (const m of body.messages) {
        if (m && typeof m.content === 'string' && (m.role === 'user' || m.role === 'assistant' || m.role === 'system')) {
          messages.push({ role: m.role, content: m.content });
        }
      }
    }

    if (messages.length === 0) {
      return NextResponse.json({ error: '请求消息不能为空。' }, { status: 400 });
    }

    const upstreamRes = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: 32768,
        temperature: 0.55,
        stream: true,
      }),
      signal: req.signal,
    });

    if (!upstreamRes.ok) {
      const rawBody = await upstreamRes.text();
      let rawErr = rawBody;
      try {
        const errJson = JSON.parse(rawBody);
        rawErr = errJson?.error?.message || errJson?.message || rawBody;
      } catch {
        // Non-JSON upstream error body; keep rawBody
      }
      return NextResponse.json(
        { error: translateUpstreamError(upstreamRes.status, rawErr) },
        { status: upstreamRes.status }
      );
    }

    if (!upstreamRes.body) {
      return NextResponse.json({ error: '上游模型未返回流式数据。' }, { status: 502 });
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder('utf-8');

    const stream = new ReadableStream({
      async start(controller) {
        const reader = upstreamRes.body!.getReader();
        let buffer = '';
        let finishReason = '';

        const sendEvent = (payload: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        };

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const { events, rest } = drainSseBuffer(buffer);
            buffer = rest;

            for (const evt of events) {
              if (evt.done) continue;
              const d = evt.data;
              if (!d) continue;

              if (d.error && typeof d.error === 'object') {
                const errObj = d.error as { code?: number; message?: string };
                sendEvent({
                  type: 'error',
                  error: translateUpstreamError(errObj.code || 500, errObj.message || ''),
                });
                continue;
              }

              const choices = d.choices as Array<{
                delta?: { content?: string; reasoning_content?: string };
                finish_reason?: string | null;
              }> | undefined;

              const choice = choices?.[0];
              if (!choice) continue;

              if (choice.finish_reason) {
                finishReason = choice.finish_reason;
              }
              if (typeof choice.delta?.reasoning_content === 'string' && choice.delta.reasoning_content.length > 0) {
                sendEvent({ type: 'reasoning', delta: choice.delta.reasoning_content });
              }
              if (typeof choice.delta?.content === 'string' && choice.delta.content.length > 0) {
                sendEvent({ type: 'content', delta: choice.delta.content });
              }
            }
          }

          sendEvent({ type: 'done', finishReason });
          controller.close();
        } catch (err) {
          const msg = err instanceof Error ? err.message : '流式读取中断';
          sendEvent({ type: 'error', error: msg });
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : '请求处理失败';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
