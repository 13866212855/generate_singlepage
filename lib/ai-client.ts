import { extractHtmlFromResponse, isHtmlComplete } from './system-prompt';
import { generateTeachingHtmlWithGemini } from './gemini-browser';

export type ProviderProtocol = 'openai' | 'gemini';

export interface AiProviderConfig {
  protocol: ProviderProtocol;
  baseUrl: string;
  apiKey: string;
  textModel: string;
  imageModel: string;
}

export const DEFAULT_AI_CONFIG: AiProviderConfig = {
  protocol: 'openai',
  baseUrl: 'https://apihub.agnes-ai.com/v1',
  apiKey: '',
  textModel: 'agnes-2.5-flash',
  imageModel: 'agnes-image-2.1-flash',
};

export interface GenerateTeachingOptions {
  config: AiProviderConfig;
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

export interface GenerateTeachingResult {
  html: string;
  rawText: string;
  continuationCount: number;
  wasTruncated: boolean;
}

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
}

async function streamOpenAiProxyTurn(
  config: AiProviderConfig,
  systemInstruction: string,
  messages: ChatMsg[],
  onReasoningDelta: () => void,
  onContentDelta: (delta: string) => void,
  signal?: AbortSignal
): Promise<{ text: string; finishReason: string }> {
  const res = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction,
      messages,
      baseUrl: config.baseUrl || undefined,
      apiKey: config.apiKey || undefined,
      model: config.textModel || 'Agnes-2.5-flash',
    }),
    signal,
  });

  if (!res.ok) {
    const rawBody = await res.text();
    let errText = rawBody;
    try {
      const errJson = JSON.parse(rawBody);
      errText = errJson?.error || rawBody;
    } catch {
      // Non-JSON error response (e.g. HTML 502/504)
    }
    throw new Error(errText || `生成请求失败（HTTP ${res.status}）`);
  }

  if (!res.body) {
    throw new Error('未收到流式响应体，请重试。');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let turnText = '';
  let finishReason = '';

  const processBlock = (block: string) => {
    for (const line of block.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr) continue;
      let evt: { type?: string; delta?: string; finishReason?: string; error?: string };
      try {
        evt = JSON.parse(jsonStr);
      } catch {
        continue;
      }

      if (evt.type === 'error') {
        throw new Error(evt.error || '模型流式生成出错');
      } else if (evt.type === 'reasoning') {
        onReasoningDelta();
      } else if (evt.type === 'content' && typeof evt.delta === 'string') {
        turnText += evt.delta;
        onContentDelta(evt.delta);
      } else if (evt.type === 'done') {
        finishReason = evt.finishReason || '';
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop() ?? '';
    for (const part of parts) {
      processBlock(part);
    }
  }
  if (buffer.trim()) {
    processBlock(buffer);
  }

  return { text: turnText, finishReason };
}

export async function generateTeachingHtml(options: GenerateTeachingOptions): Promise<GenerateTeachingResult> {
  const { config, systemInstruction, userPrompt, onProgress, signal } = options;

  if (config.protocol === 'gemini') {
    return generateTeachingHtmlWithGemini({
      apiKey: config.apiKey,
      model: config.textModel || 'gemini-2.5-flash',
      systemInstruction,
      userPrompt,
      onProgress,
      signal,
    });
  }

  const messages: ChatMsg[] = [{ role: 'user', content: userPrompt }];
  let fullRaw = '';
  let continuationCount = 0;
  let lastFinishReason = '';
  const MAX_CONTINUATIONS = 3;

  while (continuationCount <= MAX_CONTINUATIONS) {
    const round = continuationCount;
    const baseStatus =
      round === 0
        ? `正在连接 ${config.textModel || 'Agnes-2.5-flash'}...`
        : `检测到输出截断，正在自动续写第 ${round} 次...`;

    onProgress?.({
      text: fullRaw,
      charCount: fullRaw.length,
      continuationRound: round,
      statusText: baseStatus,
    });

    let reasoningChars = 0;
    const { text: turnText, finishReason } = await streamOpenAiProxyTurn(
      config,
      systemInstruction,
      messages,
      () => {
        reasoningChars += 1;
        if (fullRaw.length === 0) {
          onProgress?.({
            text: '',
            charCount: 0,
            continuationRound: round,
            statusText: `模型正在构思互动实验室设计方案（思考中 ${reasoningChars} 段）...`,
          });
        }
      },
      (delta) => {
        fullRaw += delta;
        onProgress?.({
          text: fullRaw,
          charCount: fullRaw.length,
          continuationRound: round,
          statusText:
            round === 0
              ? '正在流式生成互动实验室 HTML...'
              : `正在自动续写第 ${round} 次...`,
        });
      },
      signal
    );

    lastFinishReason = finishReason;

    if (isHtmlComplete(fullRaw)) {
      break;
    }

    const needsContinue =
      finishReason === 'length' ||
      finishReason === 'MAX_TOKENS' ||
      !extractHtmlFromResponse(fullRaw).toLowerCase().includes('</html>');

    if (!needsContinue || !turnText.trim() || continuationCount >= MAX_CONTINUATIONS) {
      break;
    }

    continuationCount += 1;
    messages.push({ role: 'assistant', content: turnText });
    messages.push({
      role: 'user',
      content:
        '输出在闭合前中断了。请从断点继续，只输出剩余 HTML 代码，不要重复前面已经输出过的标签，不要 Markdown 代码围栏，直到完整输出 </html> 结束。',
    });
  }

  const cleanedHtml = extractHtmlFromResponse(fullRaw);
  const complete = isHtmlComplete(cleanedHtml);

  if (!cleanedHtml) {
    throw new Error('模型未返回有效 HTML 内容，请重试或检查模型设置。');
  }

  return {
    html: cleanedHtml,
    rawText: fullRaw,
    continuationCount,
    wasTruncated: !complete && (lastFinishReason === 'length' || lastFinishReason === 'MAX_TOKENS'),
  };
}

/**
 * 智能图片优化：将超大图片等比缩放至最长边不超过 1200px，
 * 并转换为 WebP 高质量压缩格式，便于网络传输和手机端快速展示。
 * 浏览器不支持 WebP 时自动回退为 JPEG；任何异常均安全返回原图。
 */
export async function optimizeImageDataUrl(
  dataUrl: string,
  maxEdge = 1200,
  quality = 0.9
): Promise<string> {
  if (!dataUrl || typeof document === 'undefined' || !dataUrl.startsWith('data:')) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!w || !h) {
          resolve(dataUrl);
          return;
        }
        const scale = Math.min(1, maxEdge / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const webp = canvas.toDataURL('image/webp', quality);
        if (webp.startsWith('data:image/webp')) {
          resolve(webp);
        } else {
          resolve(canvas.toDataURL('image/jpeg', quality));
        }
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function generateTeachingIllustration(
  config: AiProviderConfig,
  prompt: string,
  size = '1024x1024'
): Promise<{ dataUrl: string; url: string; model: string }> {
  const res = await fetch('/api/generate-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      size,
      baseUrl: config.baseUrl || undefined,
      apiKey: config.apiKey || undefined,
      model: config.imageModel || 'Agnes-Image-2.1-flash',
    }),
  });

  const rawBody = await res.text();
  let data: { dataUrl?: string; url?: string; model?: string; error?: string } = {};
  try {
    data = JSON.parse(rawBody);
  } catch {
    if (!res.ok) {
      throw new Error(rawBody || `配图生成失败（HTTP ${res.status}）`);
    }
    throw new Error('配图服务返回了非 JSON 响应，请稍后重试。');
  }
  if (!res.ok) {
    throw new Error(data?.error || `配图生成失败（HTTP ${res.status}）`);
  }

  const rawDataUrl = data.dataUrl || '';
  const optimizedDataUrl = await optimizeImageDataUrl(rawDataUrl);
  return {
    dataUrl: optimizedDataUrl || rawDataUrl,
    url: data.url || '',
    model: data.model || config.imageModel || 'agnes-image-2.1-flash',
  };
}
