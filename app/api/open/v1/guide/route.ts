import { NextRequest, NextResponse } from 'next/server';
import { buildOpenApiMarkdownGuide } from '@/lib/open/guide';
import { buildOpenCorsHeaders, openOptionsResponse, resolveRequestOrigin } from '@/lib/open/http';

export const dynamic = 'force-dynamic';

export async function OPTIONS(req: NextRequest) {
  return openOptionsResponse(req);
}

export async function GET(req: NextRequest) {
  const origin = resolveRequestOrigin(req);
  const markdown = buildOpenApiMarkdownGuide(origin);

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      ...buildOpenCorsHeaders(req),
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
