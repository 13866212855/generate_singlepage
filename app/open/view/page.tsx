import Link from 'next/link';
import OpenEmbedView from '@/components/open/OpenEmbedView';
import {
  OpenRequestError,
  getImmediateCacheHit,
  normalizeOpenRequest,
} from '@/lib/open/engine';
import { verifyOpenApiTokenValue } from '@/lib/open/http';

export const dynamic = 'force-dynamic';

function firstStr(val: string | string[] | undefined): string | undefined {
  if (typeof val === 'string') return val;
  if (Array.isArray(val) && val.length > 0) return val[0];
  return undefined;
}

export default async function OpenEmbedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const token = firstStr(sp.token);

  if (!verifyOpenApiTokenValue(token)) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-2xl p-6 shadow-sm">
          <h1 className="text-base font-bold text-red-700">访问令牌无效或缺失</h1>
          <p className="mt-2 text-sm text-slate-600">
            服务端配置了 OPEN_API_KEY，请在嵌入地址中附带正确的 token 参数。
          </p>
        </div>
      </main>
    );
  }

  const rawTopic = firstStr(sp.topic)?.trim() || '';
  if (!rawTopic) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">课点工坊 · 开放嵌入页</h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            请在 URL 中传入 <code className="px-1.5 py-0.5 bg-slate-100 rounded text-xs">topic</code> 参数，例如：
          </p>
          <pre className="mt-3 p-3 rounded-xl bg-slate-900 text-slate-100 text-xs overflow-x-auto">
            {`/open/view?topic=sql查询&subject=信息技术&grade=高中`}
          </pre>
          <div className="mt-4 flex items-center gap-3">
            <Link
              href="/open/docs"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              打开在线接入文档与测试台
            </Link>
          </div>
        </div>
      </main>
    );
  }

  let normalized;
  try {
    normalized = normalizeOpenRequest({
      topic: rawTopic,
      subject: firstStr(sp.subject),
      grade: firstStr(sp.grade),
      questionContext: firstStr(sp.questionContext),
      difficultyPoints: firstStr(sp.difficultyPoints),
      objectives: firstStr(sp.objectives),
      preset: firstStr(sp.preset),
      includeQuiz: firstStr(sp.includeQuiz),
      includeStepAnimation: firstStr(sp.includeStepAnimation),
      allowCanvas3D: firstStr(sp.allowCanvas3D),
      refresh: firstStr(sp.refresh),
    });
  } catch (err) {
    const message = err instanceof OpenRequestError ? err.message : '请求参数无效';
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-2xl p-6 shadow-sm">
          <h1 className="text-base font-bold text-red-700">参数错误</h1>
          <p className="mt-2 text-sm text-slate-600">{message}</p>
        </div>
      </main>
    );
  }

  const cached = getImmediateCacheHit(normalized);
  const showToolbar = firstStr(sp.toolbar) === '1' || firstStr(sp.toolbar) === 'true';

  return (
    <OpenEmbedView
      params={{
        topic: normalized.topic,
        subject: normalized.subjectLabel,
        grade: normalized.grade,
        questionContext: normalized.questionContext,
        difficultyPoints: normalized.difficultyPoints,
        objectives: normalized.objectives,
        preset: normalized.preset,
        includeQuiz: normalized.includeQuiz,
        includeStepAnimation: normalized.includeStepAnimation,
        allowCanvas3D: normalized.allowCanvas3D,
        refresh: normalized.refresh,
        token,
      }}
      initialHtml={cached ? cached.html : null}
      initialTitle={cached ? cached.title : normalized.topic}
      initialCached={Boolean(cached)}
      showToolbar={showToolbar}
    />
  );
}
