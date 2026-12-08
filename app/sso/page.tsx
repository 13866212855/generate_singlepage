'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Cookie,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type { PublicAuthConfig } from '@/lib/auth/config';

type SsoErrorKind = 'cookie' | 'token' | 'auth' | 'general';

interface CookieDiagResult {
  checkedAt: string;
  cookiesEnabled: boolean;
  inIframe: boolean;
  clientWritable: boolean;
  sessionPresent: boolean;
}

class SsoTypedError extends Error {
  kind: SsoErrorKind;
  constructor(kind: SsoErrorKind, message: string) {
    super(message);
    this.name = 'SsoTypedError';
    this.kind = kind;
  }
}

async function runCookieDiagnostics(): Promise<CookieDiagResult> {
  const cookiesEnabled = typeof navigator !== 'undefined' ? Boolean(navigator.cookieEnabled) : false;
  let inIframe = false;
  try {
    inIframe = window.self !== window.top;
  } catch {
    inIframe = true;
  }

  let clientWritable = false;
  try {
    const probeKey = 'kd_cookie_probe';
    const isHttps = window.location.protocol === 'https:';
    const attrs = isHttps ? 'Path=/; SameSite=None; Secure' : 'Path=/; SameSite=Lax';
    document.cookie = `${probeKey}=1; ${attrs}`;
    clientWritable = document.cookie.split(';').some((item) => item.trim().startsWith(`${probeKey}=1`));
    document.cookie = `${probeKey}=; Path=/; Max-Age=0; ${isHttps ? 'SameSite=None; Secure' : 'SameSite=Lax'}`;
  } catch {
    clientWritable = false;
  }

  let sessionPresent = false;
  try {
    const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
    sessionPresent = meRes.ok;
  } catch {
    sessionPresent = false;
  }

  return {
    checkedAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
    cookiesEnabled,
    inIframe,
    clientWritable,
    sessionPresent,
  };
}

export default function SsoPage() {
  const router = useRouter();
  const [status, setStatus] = useState<'verifying' | 'error'>('verifying');
  const [errorKind, setErrorKind] = useState<SsoErrorKind>('general');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [config, setConfig] = useState<PublicAuthConfig | null>(null);
  const [showCookieGuide, setShowCookieGuide] = useState(false);
  const [diag, setDiag] = useState<CookieDiagResult | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);

  const handleRunDiagnostics = useCallback(async () => {
    setDiagLoading(true);
    try {
      const result = await runCookieDiagnostics();
      setDiag(result);
      if (result.sessionPresent) {
        router.replace('/');
        router.refresh();
      }
    } finally {
      setDiagLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    const hash = window.location.hash || '';
    const match = hash.match(/[#&]t=([^&]+)/);
    const token = match ? decodeURIComponent(match[1]) : '';

    // Clear token from address bar immediately
    if (window.location.hash) {
      window.history.replaceState(null, '', '/sso');
    }

    fetch('/api/auth/config', { cache: 'no-store' })
      .then((r) => r.json())
      .then((c: PublicAuthConfig) => {
        if (active) setConfig(c);
      })
      .catch(() => {});

    if (!token) {
      queueMicrotask(() => {
        if (!active) return;
        setStatus('error');
        setErrorKind('token');
        setErrorMsg('未从个性化学习平台接收到有效登录凭证，请回到平台重新进入。');
        runCookieDiagnostics().then((res) => {
          if (active) setDiag(res);
        });
      });
      return () => {
        active = false;
      };
    }

    fetch('/api/auth/sso', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new SsoTypedError('auth', data?.error || '单点登录核验失败');
        }
        const meCheck = await fetch('/api/auth/me', { cache: 'no-store' });
        if (!meCheck.ok) {
          throw new SsoTypedError(
            'cookie',
            '平台身份已核验通过，但浏览器未能保存登录 Session Cookie（常见于嵌入 iframe 场景被浏览器策略拦截）。'
          );
        }
        if (active) {
          router.replace('/');
          router.refresh();
        }
      })
      .catch(async (err: unknown) => {
        if (!active) return;
        const kind = err instanceof SsoTypedError ? err.kind : 'general';
        setStatus('error');
        setErrorKind(kind);
        setErrorMsg(err instanceof Error ? err.message : '单点登录失败');
        if (kind === 'cookie') {
          setShowCookieGuide(true);
        }
        const res = await runCookieDiagnostics();
        if (active) {
          setDiag(res);
          if (res.inIframe && !res.clientWritable) {
            setShowCookieGuide(true);
          }
        }
      });

    return () => {
      active = false;
    };
  }, [router]);

  const isCookieIssue = errorKind === 'cookie' || (diag !== null && (!diag.clientWritable || !diag.cookiesEnabled));

  return (
    <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center px-4 py-10">
      <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-7 shadow-sm">
        <div className="text-center">
          <div className="text-xs font-semibold text-blue-700 mb-1">课点工坊 · 统一身份单点登录</div>
          <h1 className="text-xl font-bold text-slate-900">单点登录处理</h1>
        </div>

        {status === 'verifying' ? (
          <div className="mt-5 py-6 text-center space-y-2">
            <RefreshCw className="w-5 h-5 text-blue-700 animate-spin mx-auto" />
            <p className="text-sm text-slate-600">
              正在核验个性化学习平台登录身份并同步教师信息，请稍候...
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900 text-left leading-relaxed flex gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <div>{errorMsg}</div>
            </div>

            {(showCookieGuide || isCookieIssue || diag?.inIframe) && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-left space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-amber-950">
                    <Cookie className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>检查第三方 Cookie 操作指南</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRunDiagnostics}
                    disabled={diagLoading}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-xs font-semibold text-amber-900 hover:bg-amber-100/60 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${diagLoading ? 'animate-spin' : ''}`} />
                    <span>{diagLoading ? '检测中...' : '重新检测 Cookie'}</span>
                  </button>
                </div>

                {diag && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <div className="bg-white/90 border border-amber-200/80 rounded-lg px-2.5 py-2 flex items-center gap-1.5">
                      {diag.cookiesEnabled ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      )}
                      <span className="text-slate-700">
                        Cookie：{diag.cookiesEnabled ? '已开启' : '已禁用'}
                      </span>
                    </div>
                    <div className="bg-white/90 border border-amber-200/80 rounded-lg px-2.5 py-2 flex items-center gap-1.5">
                      <ShieldAlert
                        className={`w-3.5 h-3.5 shrink-0 ${
                          diag.inIframe ? 'text-amber-600' : 'text-emerald-600'
                        }`}
                      />
                      <span className="text-slate-700">
                        窗口：{diag.inIframe ? '嵌套 iframe' : '独立标签页'}
                      </span>
                    </div>
                    <div className="bg-white/90 border border-amber-200/80 rounded-lg px-2.5 py-2 flex items-center gap-1.5">
                      {diag.clientWritable ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      )}
                      <span className="text-slate-700">
                        写入：{diag.clientWritable ? '正常' : '被拦截'}
                      </span>
                    </div>
                  </div>
                )}

                <div className="text-xs text-amber-950 space-y-2 leading-relaxed">
                  <p className="font-semibold">若处于嵌入 iframe 场景导致无法写入 Session Cookie，请按以下步骤排查：</p>
                  <ol className="list-decimal pl-4 space-y-1.5 text-slate-700">
                    <li>
                      <strong className="text-slate-900">在新标签页中独立打开（最快解决）：</strong>
                      点击下方「在新标签页打开登录」按钮脱离 iframe 限制，即可正常保存登录状态。
                    </li>
                    <li>
                      <strong className="text-slate-900">Chrome / Edge 浏览器放行第三方 Cookie：</strong>
                      点击地址栏左侧的「锁 / 站点信息」图标 →「Cookie 和网站数据」→ 开启允许第三方 Cookie；或在「设置 → 隐私和安全 → 第三方 Cookie」中将当前域名加入允许列表后刷新重试。
                    </li>
                    <li>
                      <strong className="text-slate-900">Safari / 无痕窗口提示：</strong>
                      Safari 请关闭「阻止跨站跟踪」；浏览器的无痕/隐私模式默认拦截第三方 Cookie，建议改用普通窗口或新标签页打开。
                    </li>
                  </ol>
                </div>

                <div className="pt-1 flex flex-wrap gap-2">
                  <a
                    href="/login"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold transition-colors"
                  >
                    <span>在新标签页打开登录</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  {config?.ssoEntryUrl && (
                    <a
                      href={config.ssoEntryUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100/70 text-amber-950 text-xs font-semibold transition-colors"
                    >
                      <span>新标签页从平台重新进入</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            )}

            {!showCookieGuide && !isCookieIssue && !diag?.inIframe && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setShowCookieGuide(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-700 cursor-pointer"
                >
                  <Cookie className="w-3.5 h-3.5" />
                  <span>登录状态未保存？查看「检查第三方 Cookie」指南</span>
                </button>
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-1">
              {config?.platformWebUrl && (
                <a
                  href={config.platformWebUrl}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold text-center transition-colors"
                >
                  返回个性化学习平台
                </a>
              )}
              <Link
                href="/login"
                className="w-full py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold text-center transition-colors"
              >
                使用账号密码登录
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
