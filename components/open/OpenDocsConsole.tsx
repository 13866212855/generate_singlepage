'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  ClipboardCopy,
  Code2,
  ExternalLink,
  Play,
  Sparkles,
  Terminal,
} from 'lucide-react';

interface OpenDocsConsoleProps {
  initialOrigin: string;
  cacheCount: number;
  totalHits: number;
  authRequired: boolean;
}

export default function OpenDocsConsole({
  initialOrigin,
  cacheCount,
  totalHits,
  authRequired,
}: OpenDocsConsoleProps) {
  const [origin] = useState<string>(() =>
    typeof window !== 'undefined' && window.location.origin ? window.location.origin : initialOrigin
  );

  const [topic, setTopic] = useState('sql查询');
  const [subject, setSubject] = useState('信息技术');
  const [grade, setGrade] = useState('高中');
  const [questionContext, setQuestionContext] = useState('学生分不清 WHERE 和 HAVING 的区别');
  const [preset, setPreset] = useState<'lab' | 'quick'>('quick');
  const [showToolbar, setShowToolbar] = useState(true);
  const [previewSrc, setPreviewSrc] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const embedPath = useMemo(() => {
    const sp = new URLSearchParams();
    sp.set('topic', topic.trim() || 'sql查询');
    if (subject.trim()) sp.set('subject', subject.trim());
    if (grade.trim()) sp.set('grade', grade.trim());
    if (questionContext.trim()) sp.set('questionContext', questionContext.trim());
    if (preset) sp.set('preset', preset);
    if (showToolbar) sp.set('toolbar', '1');
    return `/open/view?${sp.toString()}`;
  }, [topic, subject, grade, questionContext, preset, showToolbar]);

  const fullEmbedUrl = `${origin}${embedPath}`;

  const iframeSnippet = `<iframe
  src="${fullEmbedUrl}"
  style="width: 100%; height: 680px; border: 0; border-radius: 12px;"
  sandbox="allow-scripts"
  title="${topic.trim() || '知识点'}互动讲解"
></iframe>`;

  const agentPrompt = `请在当前 Web 应用中接入本地「课点工坊」单页互动教学生成服务（服务地址：${origin}）。

当学生在学习或做题遇到不懂的知识点时，打开一个模态弹窗或侧边抽屉，直接嵌入一个 iframe：
src="${origin}/open/view?topic=<URL编码知识点>&subject=<学科>&grade=<学段>&questionContext=<可选错题或困惑上下文>&preset=quick"

接入规范：
1. iframe 请设置 sandbox="allow-scripts"，建议高度 680px、width: 100%、border: 0。
2. 该地址内置首次生成实时进度页面与本地 SQLite 缓存：第一次请求约 25～60 秒自动呈现，第二次访问同一知识点会毫秒级秒开，当前应用无需自己写轮询或调大模型。
3. 如需在代码中自行获取 HTML 字符串，可调用 POST ${origin}/api/open/v1/explain（JSON 参数相同，stream: true 返回 SSE 进度流，stream: false 返回同步 JSON），或查看完整接口文档：${origin}/api/open/v1/guide。`;

  const fetchExample = `const res = await fetch('${origin}/api/open/v1/explain', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    topic: '${topic.trim() || 'sql查询'}',
    subject: '${subject.trim() || '信息技术'}',
    grade: '${grade.trim() || '高中'}',
    questionContext: '${questionContext.trim()}',
    preset: '${preset}',
    stream: false
  })
});
const data = await res.json();
// data.html 即为完整可离线运行的单文件 HTML`;

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      <header className="sticky top-0 z-20 h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-blue-700 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            返回工作台
          </Link>
          <span className="text-slate-300">|</span>
          <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
            开放嵌入与第三方接入控制台
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs shrink-0">
          <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
            {authRequired ? '已启用 OPEN_API_KEY 校验' : '本地零配置免登录可用'}
          </span>
          <span className="hidden sm:inline-block px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-medium tabular-nums">
            已缓存 {cacheCount} 页 · 累计命中 {totalHits} 次
          </span>
        </div>
      </header>

      <main className="max-w-[1320px] mx-auto px-6 py-6 space-y-6">
        {/* Card 1: One-click AI Agent Prompt */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md">
                <Sparkles className="w-3.5 h-3.5" />
                推荐给其他智能体阅读 / 接入
              </div>
              <h2 className="mt-2.5 text-lg font-bold text-slate-900">
                一键复制「智能体接入提示词」与在线文档地址
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                当你用智能体开发其他本地 Web 应用（如个性化学习平台答疑弹窗）时，直接把下面这段提示词发给智能体即可零沟通接入。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href="/api/open/v1/guide"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:border-blue-600 hover:text-blue-700 rounded-lg"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                查看在线 Markdown 文档 (/api/open/v1/guide)
              </a>
              <button
                type="button"
                onClick={() => copyText('agent', agentPrompt)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                {copiedId === 'agent' ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
                {copiedId === 'agent' ? '已复制提示词' : '复制给智能体的接入提示词'}
              </button>
            </div>
          </div>

          <pre className="mt-4 p-4 rounded-xl bg-slate-900 text-slate-100 text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap">
            {agentPrompt}
          </pre>
        </section>

        {/* Card 2: Interactive Embed Playground */}
        <section className="grid grid-cols-1 lg:grid-cols-[420px_1fr] gap-6 items-start">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Code2 className="w-4 h-4 text-blue-700" />
              <span>嵌入式调用联调台（/open/view）</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                知识点名称 (topic) *
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                placeholder="例如：sql查询"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  学科 (subject)
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  学段 (grade)
                </label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  <option value="小学高段（5-6年级）">小学高段</option>
                  <option value="初中">初中</option>
                  <option value="高中">高中</option>
                  <option value="中职">中职</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                学生困惑/错题上下文 (questionContext，可选)
              </label>
              <textarea
                rows={2}
                value={questionContext}
                onChange={(e) => setQuestionContext(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-slate-700">模式：</span>
                <button
                  type="button"
                  onClick={() => setPreset('quick')}
                  className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                    preset === 'quick'
                      ? 'bg-blue-50 border-blue-300 text-blue-800 font-semibold'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  quick (更快答疑)
                </button>
                <button
                  type="button"
                  onClick={() => setPreset('lab')}
                  className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                    preset === 'lab'
                      ? 'bg-blue-50 border-blue-300 text-blue-800 font-semibold'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  lab (完整实验)
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showToolbar}
                onChange={(e) => setShowToolbar(e.target.checked)}
                className="rounded border-slate-300 text-blue-700"
              />
              <span>显示顶部工具条 (toolbar=1，含重新生成与下载)</span>
            </label>

            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setPreviewSrc(embedPath)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                立即嵌入预览测试
              </button>
              <a
                href={embedPath}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:border-blue-600 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
              >
                新标签打开
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">生成的 iframe 代码</span>
                <button
                  type="button"
                  onClick={() => copyText('iframe', iframeSnippet)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  {copiedId === 'iframe' ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
                  {copiedId === 'iframe' ? '已复制' : '复制代码'}
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700 overflow-x-auto">
                {iframeSnippet}
              </pre>
            </div>
          </div>

          {/* Right Live Embed Stage */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <span className="text-sm font-bold text-slate-900">实时嵌入效果预览</span>
              <span className="text-xs text-slate-500 truncate max-w-[420px] font-mono">
                {previewSrc || fullEmbedUrl}
              </span>
            </div>

            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-100 overflow-hidden h-[660px]">
              {previewSrc ? (
                <iframe
                  key={previewSrc}
                  src={previewSrc}
                  sandbox="allow-scripts"
                  title="开放嵌入实时测试"
                  className="w-full h-full border-0 block bg-white"
                />
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-6">
                  <Play className="w-10 h-10 text-slate-300 mb-3" />
                  <p className="text-sm font-semibold text-slate-700">
                    点击左侧「立即嵌入预览测试」
                  </p>
                  <p className="mt-1 text-xs text-slate-500 max-w-md">
                    将完全模拟第三方应用通过 iframe 嵌入 /open/view 的真实效果：首次展示实时进度并自动切换为成品，第二次点击同一参数将直接毫秒级命中缓存。
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Card 3: Raw API Reference */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-3">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Terminal className="w-4 h-4 text-blue-700" />
              <span>如需自行获取 HTML 源码：API 调用示例</span>
            </div>
            <button
              type="button"
              onClick={() => copyText('fetch', fetchExample)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              {copiedId === 'fetch' ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
              {copiedId === 'fetch' ? '已复制' : '复制 fetch 示例'}
            </button>
          </div>
          <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
            {fetchExample}
          </pre>
        </section>
      </main>
    </div>
  );
}
