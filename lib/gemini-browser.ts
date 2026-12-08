import { extractHtmlFromResponse, isHtmlComplete } from './system-prompt';

export interface GeminiCallOptions {
  apiKey: string;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  onProgress?: (info: {
    text: string;
    charCount: number;
    continuationRound: number;
    statusText: string;
  }) => void;
  signal?: AbortSignal;
}

export interface GeminiCallResult {
  html: string;
  rawText: string;
  continuationCount: number;
  wasTruncated: boolean;
}

interface GeminiContentPart {
  text?: string;
}

interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiContentPart[];
}

interface GeminiStreamChunk {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
    finishReason?: string;
  }>;
  promptFeedback?: {
    blockReason?: string;
    blockReasonMessage?: string;
  };
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

export function translateGeminiError(status: number, rawMessage: string, finishReason?: string, blockReason?: string): string {
  const msg = (rawMessage || '').toLowerCase();

  if (blockReason || finishReason === 'SAFETY' || finishReason === 'RECITATION' || finishReason === 'PROHIBITED_CONTENT') {
    return `内容安全或合规拦截（原因：${blockReason || finishReason}）。建议微调知识点描述或删去敏感字词后重试。`;
  }

  if (status === 400 && (msg.includes('api key') || msg.includes('api_key_invalid'))) {
    return 'API Key 无效，请检查设置中粘贴的 Google Gemini API Key 是否完整、无多余空格。';
  }

  if (status === 401 || status === 403 || msg.includes('permission_denied') || msg.includes('unauthenticated')) {
    return 'API Key 权限不足或已被禁用（401/403），请确认该 Key 已在 Google AI Studio 启用 Generative Language API。';
  }

  if (status === 404 || msg.includes('not_found') || msg.includes('is not found')) {
    return `所选模型不可用（404）。请在「API 设置」中切换为 gemini-2.5-flash 或检查自定义模型 ID 拼写。`;
  }

  if (status === 429 || msg.includes('resource_exhausted') || msg.includes('quota')) {
    return 'API 配额已达上限或请求过于频繁（429 RESOURCE_EXHAUSTED）。请稍等数十秒再试，或切换其他可用模型 / 付费额度 Key。';
  }

  if (status === 400) {
    return `请求参数错误（400）：${rawMessage || '请检查模型名称或输入内容是否过长。'}`;
  }

  if (status >= 500) {
    return `Google Gemini 服务暂时繁忙或出现内部错误（${status}），请稍后重试。`;
  }

  if (msg.includes('failed to fetch') || msg.includes('networkerror') || msg.includes('cors')) {
    return '网络请求失败或跨域受阻，请检查当前网络能否访问 generativelanguage.googleapis.com。';
  }

  return rawMessage || `调用 Gemini 失败（状态码 ${status}），请检查网络与 API Key。`;
}

async function streamSingleTurn(
  apiKey: string,
  model: string,
  systemInstruction: string,
  contents: GeminiContent[],
  onDelta: (delta: string) => void,
  signal?: AbortSignal
): Promise<{ text: string; finishReason: string }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model.trim())}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey.trim())}`;

  const body = {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents,
    generationConfig: {
      maxOutputTokens: 16384,
      temperature: 0.55,
    },
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    const rawBody = await response.text();
    let errText = rawBody;
    try {
      const errJson = JSON.parse(rawBody);
      errText = errJson?.error?.message || rawBody;
    } catch {
      // Non-JSON error body
    }
    throw new Error(translateGeminiError(response.status, errText));
  }

  if (!response.body) {
    throw new Error('浏览器未收到流式响应体，请更换现代浏览器或检查网络代理。');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let turnText = '';
  let finishReason = '';

  const processEventBlock = (block: string) => {
    const lines = block.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr || jsonStr === '[DONE]') continue;

      let parsed: GeminiStreamChunk;
      try {
        parsed = JSON.parse(jsonStr);
      } catch {
        continue;
      }

      if (parsed.error) {
        throw new Error(translateGeminiError(parsed.error.code || 500, parsed.error.message || ''));
      }

      if (parsed.promptFeedback?.blockReason) {
        throw new Error(
          translateGeminiError(
            400,
            parsed.promptFeedback.blockReasonMessage || '',
            undefined,
            parsed.promptFeedback.blockReason
          )
        );
      }

      const candidate = parsed.candidates?.[0];
      if (candidate?.finishReason) {
        finishReason = candidate.finishReason;
      }
      const parts = candidate?.content?.parts;
      if (Array.isArray(parts)) {
        for (const p of parts) {
          if (typeof p.text === 'string' && p.text.length > 0) {
            turnText += p.text;
            onDelta(p.text);
          }
        }
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split(/\r?\n\r?\n/);
    buffer = events.pop() ?? '';
    for (const evt of events) {
      processEventBlock(evt);
    }
  }

  if (buffer.trim()) {
    processEventBlock(buffer);
  }

  if (finishReason === 'SAFETY' || finishReason === 'RECITATION' || finishReason === 'PROHIBITED_CONTENT') {
    throw new Error(translateGeminiError(400, '', finishReason));
  }

  return { text: turnText, finishReason };
}

export async function generateTeachingHtmlWithGemini(options: GeminiCallOptions): Promise<GeminiCallResult> {
  const { apiKey, model, systemInstruction, userPrompt, onProgress, signal } = options;

  if (!apiKey.trim()) {
    throw new Error('请先在右上角「API 设置」中填写 Google Gemini API Key，或切换到「提示词工厂」免 Key 模式。');
  }

  const contents: GeminiContent[] = [
    {
      role: 'user',
      parts: [{ text: userPrompt }],
    },
  ];

  let fullRaw = '';
  let continuationCount = 0;
  let lastFinishReason = '';
  const MAX_CONTINUATIONS = 3;

  while (continuationCount <= MAX_CONTINUATIONS) {
    const round = continuationCount;
    const statusText =
      round === 0
        ? '正在流式生成互动实验室 HTML...'
        : `检测到输出截断，正在自动续写第 ${round} 次...`;

    onProgress?.({
      text: fullRaw,
      charCount: fullRaw.length,
      continuationRound: round,
      statusText,
    });

    const { text: turnText, finishReason } = await streamSingleTurn(
      apiKey,
      model,
      systemInstruction,
      contents,
      (delta) => {
        fullRaw += delta;
        onProgress?.({
          text: fullRaw,
          charCount: fullRaw.length,
          continuationRound: round,
          statusText,
        });
      },
      signal
    );

    lastFinishReason = finishReason;

    // Check if HTML is already complete
    if (isHtmlComplete(fullRaw)) {
      break;
    }

    // If not complete and either MAX_TOKENS or missing </html>, auto-continue
    const needsContinue =
      finishReason === 'MAX_TOKENS' ||
      !extractHtmlFromResponse(fullRaw).toLowerCase().includes('</html>');

    if (!needsContinue || !turnText.trim() || continuationCount >= MAX_CONTINUATIONS) {
      break;
    }

    continuationCount += 1;
    contents.push({
      role: 'model',
      parts: [{ text: turnText }],
    });
    contents.push({
      role: 'user',
      parts: [
        {
          text: '输出在闭合前中断了。请从断点继续，只输出剩余 HTML 代码，不要重复前面已经输出过的标签，不要 Markdown 代码围栏，直到完整输出 </html> 结束。',
        },
      ],
    });
  }

  const cleanedHtml = extractHtmlFromResponse(fullRaw);
  const complete = isHtmlComplete(cleanedHtml);

  if (!cleanedHtml) {
    throw new Error('模型未返回有效 HTML 内容，请重试或更换模型。');
  }

  return {
    html: cleanedHtml,
    rawText: fullRaw,
    continuationCount,
    wasTruncated: !complete && lastFinishReason === 'MAX_TOKENS',
  };
}
