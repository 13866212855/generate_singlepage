'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Loader2, RefreshCw, Sparkles, AlertCircle } from 'lucide-react';

export interface OpenEmbedParams {
  topic: string;
  subject: string;
  grade: string;
  questionContext: string;
  difficultyPoints: string;
  objectives: string;
  preset: 'lab' | 'quick';
  includeQuiz: boolean;
  includeStepAnimation: boolean;
  allowCanvas3D: boolean;
  refresh: boolean;
  token?: string;
}

interface OpenEmbedViewProps {
  params: OpenEmbedParams;
  initialHtml: string | null;
  initialTitle: string;
  initialCached: boolean;
  showToolbar: boolean;
}

type StageKey = 'queued' | 'connecting' | 'thinking' | 'generating' | 'continuing' | 'done';

const STAGE_ORDER: Array<{ key: StageKey; label: string }> = [
  { key: 'thinking', label: '1. 拆解知识点与卡壳点' },
  { key: 'generating', label: '2. 构建交互实验室与练习' },
  { key: 'done', label: '3. 校验页面并写入本地缓存' },
];

export default function OpenEmbedView({
  params,
  initialHtml,
  initialTitle,
  initialCached,
  showToolbar,
}: OpenEmbedViewProps) {
  const [html, setHtml] = useState<string | null>(initialHtml);
  const [title, setTitle] = useState<string>(initialTitle || params.topic);
  const [cached, setCached] = useState<boolean>(initialCached);
  const [stage, setStage] = useState<StageKey>(initialHtml ? 'done' : 'connecting');
  const [statusText, setStatusText] = useState<string>(
    initialHtml ? '已命中缓存' : `正在为「${params.topic}」准备互动讲解页...`
  );
  const [charCount, setCharCount] = useState<number>(initialHtml?.length || 0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [error, setError] = useState<string>('');
  const [runNonce, setRunNonce] = useState<number>(0);
  const forceRefreshRef = useRef<boolean>(params.refresh);

  const startGeneration = useCallback(async (forceRefresh: boolean, signal: AbortSignal) => {
    setError('');
    setHtml(null);
    setCached(false);
    setStage('connecting');
    setCharCount(0);
    setElapsedSec(0);
    setStatusText(`正在为「${params.topic}」连接教学演示引擎...`);

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (params.token) {
      headers.Authorization = `Bearer ${params.token}`;
    }

    const res = await fetch('/api/open/v1/explain', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        topic: params.topic,
        subject: params.subject,
        grade: params.grade,
        questionContext: params.questionContext || undefined,
        difficultyPoints: params.difficultyPoints || undefined,
        objectives: params.objectives || undefined,
        preset: params.preset,
        includeQuiz: params.includeQuiz,
        includeStepAnimation: params.includeStepAnimation,
        allowCanvas3D: params.allowCanvas3D,
        refresh: forceRefresh,
        stream: true,
      }),
      signal,
    });

    if (!res.ok) {
      const raw = await res.text();
      let msg = raw;
      try {
        const parsed = JSON.parse(raw);
        msg = parsed?.error || raw;
      } catch {
        // Keep raw text
      }
      throw new Error(msg || `生成请求失败（HTTP ${res.status}）`);
    }

    if (!res.body) {
      throw new Error('服务端未返回流式进度数据');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    const handleBlock = (block: string) => {
      for (const line of block.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payloadStr = trimmed.slice(5).trim();
        if (!payloadStr) continue;
        let evt: {
          type?: string;
          stage?: StageKey;
          chars?: number;
          message?: string;
          title?: string;
          html?: string;
          error?: string;
          result?: { html: string; title: string; cached: boolean; charCount: number };
        };
        try {
          evt = JSON.parse(payloadStr);
        } catch {
          continue;
        }

        if (evt.type === 'hit' && evt.html) {
          setHtml(evt.html);
          setTitle(evt.title || params.topic);
          setCached(true);
          setStage('done');
          setCharCount(evt.html.length);
          return;
        }

        if (evt.type === 'queued') {
          setStage('queued');
          if (evt.message) setStatusText(evt.message);
        } else if (evt.type === 'progress') {
          if (evt.stage) setStage(evt.stage);
          if (typeof evt.chars === 'number') setCharCount(evt.chars);
          if (evt.message) setStatusText(evt.message);
        } else if (evt.type === 'done' && evt.result?.html) {
          setHtml(evt.result.html);
          setTitle(evt.result.title || params.topic);
          setCached(Boolean(evt.result.cached));
          setCharCount(evt.result.html.length);
          setStage('done');
        } else if (evt.type === 'error') {
          throw new Error(evt.error || '互动页面生成失败');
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
        handleBlock(part);
      }
    }
    if (buffer.trim()) {
      handleBlock(buffer);
    }
  }, [params]);

  useEffect(() => {
    if (initialHtml && runNonce === 0) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);

    startGeneration(forceRefreshRef.current, controller.signal).catch((err) => {
      if (controller.signal.aborted) return;
      const msg = err instanceof Error ? err.message : '生成过程发生错误，请稍后重试。';
      setError(msg);
    });

    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [initialHtml, runNonce, startGeneration]);

  const handleRegenerate = () => {
    forceRefreshRef.current = true;
    setRunNonce((n) => n + 1);
  };

  const handleDownload = () => {
    if (!html) return;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || params.topic || 'teaching-demo').replace(/[\\/:*?"<>|]/g, '_')}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stepActiveIndex =
    stage === 'done'
      ? 2
      : stage === 'generating' || stage === 'continuing'
      ? 1
      : 0;

  return (
    <div className="min-h-screen h-screen flex flex-col bg-slate-50 text-slate-900">
      {showToolbar && (
        <header className="h-11 px-4 bg-white border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold text-slate-900 truncate">{title}</span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
              {params.subject} · {params.grade}
            </span>
            {html && (
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                  cached ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700'
                }`}
              >
                {cached ? '缓存秒开' : '本次生成并已缓存'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRegenerate}
              disabled={!html && !error}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:border-blue-600 hover:text-blue-700 rounded-md disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              重新生成
            </button>
            {html && (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                下载 HTML
              </button>
            )}
          </div>
        </header>
      )}

      {html ? (
        <iframe
          title={title || params.topic}
          srcDoc={html}
          sandbox="allow-scripts"
          className="w-full flex-1 border-0 block bg-white"
        />
      ) : error ? (
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-red-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-2.5 text-red-700 font-bold text-base">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>互动讲解页生成失败</span>
            </div>
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{error}</p>
            <button
              type="button"
              onClick={() => setRunNonce((n) => n + 1)}
              className="mt-5 w-full py-2.5 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              重新尝试生成
            </button>
          </div>
        </main>
      ) : (
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
                <Sparkles className="w-3.5 h-3.5" />
                首次构建互动讲解页
              </span>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                已用时 {elapsedSec}s
              </span>
            </div>

            <h1 className="mt-4 text-xl font-bold text-slate-900 tracking-tight">
              {params.topic}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {params.subject} · {params.grade}
              {params.questionContext ? ' · 已结合当前错题/困惑上下文定制' : ''}
            </p>

            <div className="mt-5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3">
              <Loader2 className="w-5 h-5 text-blue-700 animate-spin shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-800 truncate">{statusText}</div>
                <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                  {charCount > 0
                    ? `已流式接收 ${charCount.toLocaleString()} 字符，完成后将自动切换并缓存...`
                    : '首次生成约需 25～60 秒，之后再点同一知识点将毫秒级秒开'}
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              {STAGE_ORDER.map((item, idx) => {
                const isDone = idx < stepActiveIndex;
                const isCurrent = idx === stepActiveIndex;
                return (
                  <div
                    key={item.key}
                    className={`flex items-center gap-2.5 text-xs px-3 py-2 rounded-lg border ${
                      isCurrent
                        ? 'bg-blue-50/70 border-blue-200 text-blue-900 font-semibold'
                        : isDone
                        ? 'bg-emerald-50/60 border-emerald-200 text-emerald-800 font-medium'
                        : 'bg-white border-slate-200 text-slate-400'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : isCurrent ? (
                      <Loader2 className="w-4 h-4 text-blue-700 animate-spin shrink-0" />
                    ) : (
                      <span className="w-4 h-4 rounded-full border border-slate-300 inline-block shrink-0" />
                    )}
                    <span>{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
