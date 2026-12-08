import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/session';

interface GenerateImageBody {
  prompt?: string;
  size?: string;
  baseUrl?: string;
  apiKey?: string;
  model?: string;
}

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: '请先登录后再使用 AI 配图功能' }, { status: 401 });
    }
    const body = (await req.json()) as GenerateImageBody;
    const prompt = body.prompt?.trim();
    if (!prompt) {
      return NextResponse.json({ error: '请填写图片生成描述词。' }, { status: 400 });
    }

    const baseUrl = normalizeBaseUrl(
      body.baseUrl?.trim() || process.env.AGNES_API_BASE_URL || 'https://apihub.agnes-ai.com/v1'
    );
    const deprecatedKey = 'sk-vWM7RHG5n7bljBNi3GgHfygxqiKlUYrPWZLLSUByIGm4BiM9';
    const clientKey = body.apiKey?.trim() === deprecatedKey ? '' : body.apiKey?.trim();
    const apiKey = clientKey || process.env.AGNES_API_KEY?.trim() || '';
    const model = body.model?.trim() || process.env.AGNES_IMAGE_MODEL?.trim() || 'agnes-image-2.1-flash';

    if (!apiKey) {
      return NextResponse.json({ error: '未配置图片模型 API Key。' }, { status: 400 });
    }

    const res = await fetch(`${baseUrl}/images/generations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        prompt,
        n: 1,
        size: body.size || '1024x1024',
      }),
    });

    if (!res.ok) {
      const rawBody = await res.text();
      let errMsg = rawBody;
      try {
        const errJson = JSON.parse(rawBody);
        errMsg = errJson?.error?.message || errJson?.message || rawBody;
      } catch {
        // Non-JSON upstream error body
      }
      return NextResponse.json(
        { error: `图片生成失败（HTTP ${res.status}）：${errMsg}` },
        { status: res.status }
      );
    }

    const data = (await res.json()) as {
      data?: Array<{ url?: string; b64_json?: string }>;
    };

    const item = data?.data?.[0];
    if (!item) {
      return NextResponse.json({ error: '模型未返回图片结果。' }, { status: 502 });
    }

    // Convert remote URL to base64 data URI on server so the exported HTML stays 100% offline-capable
    let dataUrl = '';
    if (item.b64_json) {
      dataUrl = `data:image/png;base64,${item.b64_json}`;
    } else if (item.url) {
      try {
        const imgRes = await fetch(item.url);
        if (imgRes.ok) {
          const contentType = imgRes.headers.get('content-type') || 'image/png';
          const arrayBuf = await imgRes.arrayBuffer();
          const b64 = Buffer.from(arrayBuf).toString('base64');
          dataUrl = `data:${contentType};base64,${b64}`;
        }
      } catch {
        // Fallback to URL if direct fetch fails
      }
    }

    return NextResponse.json({
      url: item.url || '',
      dataUrl: dataUrl || item.url || '',
      model,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : '图片生成服务异常';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
