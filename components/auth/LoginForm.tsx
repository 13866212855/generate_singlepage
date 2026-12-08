'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowRight, ExternalLink, Lock, User } from 'lucide-react';
import type { PublicAuthConfig } from '@/lib/auth/config';

interface LoginFormProps {
  initialConfig: PublicAuthConfig;
}

export default function LoginForm({ initialConfig }: LoginFormProps) {
  const router = useRouter();
  const [config, setConfig] = useState<PublicAuthConfig>(initialConfig);
  const [isPublicBrowserHost, setIsPublicBrowserHost] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const host = window.location.hostname.toLowerCase();
      const isLocalHost =
        host === 'localhost' ||
        host === '127.0.0.1' ||
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
      setIsPublicBrowserHost(!isLocalHost);
    });

    fetch('/api/auth/config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: PublicAuthConfig | null) => {
        if (active && data && data.mode) setConfig(data);
      })
      .catch(() => {});

    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => {
        if (r.ok && active) router.replace('/');
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('请输入用户名和密码');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const baseErr = data?.error || '登录失败，请检查账号或密码';
        if (res.status === 401 && config.mode === 'local') {
          setError(
            `${baseErr}（当前处于「本地独立模式」，仅验证本地注册账号，不会请求外部学习平台；如需用平台账号登录，请在环境变量中将 AUTH_MODE 设为 platform 并重启生效）`
          );
        } else {
          setError(baseErr);
        }
        return;
      }

      // Confirm session cookie was stored by the browser (catches blocked 3rd-party iframe cookies)
      const meCheck = await fetch('/api/auth/me', { cache: 'no-store' });
      if (!meCheck.ok) {
        setError(
          '账号密码已验证通过，但浏览器未能保存登录 Cookie。若当前处于嵌入预览窗口，请允许第三方 Cookie 或在新标签页中打开本应用后再试。'
        );
        return;
      }

      router.replace('/');
      router.refresh();
    } catch {
      setError('网络连接失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const showCloudPrivateWarning =
    config.mode === 'platform' && Boolean(config.platformIsPrivateAddress) && isPublicBrowserHost;

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
        <div className="mb-6">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xs font-semibold text-blue-700">课点工坊 · 教师单页互动教研室</span>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                config.mode === 'platform'
                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              {config.mode === 'platform' ? '平台统一认证模式' : '本地独立模式'}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">登录系统</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            本应用需教师或管理员登录后使用，自动保存您的个人教学演示作品库。
          </p>
        </div>

        <div className="space-y-5">
          {showCloudPrivateWarning && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed flex gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                当前处于云端访问环境，但 <code>PLATFORM_BASE_URL</code> 配置为内网/容器地址，云端无法直连学习平台验证教师账号。请改为可被公网访问的 <code>https://...</code> 平台后端地址（或临时使用本地管理员 <code>admin</code> / 切换 <code>AUTH_MODE=local</code> 测试）。
              </div>
            </div>
          )}

          {config.mode === 'platform' && config.ssoEnabled && (
            <div className="space-y-3">
              <a
                href={config.ssoEntryUrl}
                className="w-full py-3 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <span>从{config.platformName}进入</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <p className="text-xs text-slate-500 text-center">
                推荐已登录{config.platformName}的教师直接点击上方按钮免密进入
              </p>

              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-white px-3 text-slate-400">或使用账号密码登录</span>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="loginUsername" className="block text-xs font-semibold text-slate-700 mb-1.5">
                用户名
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="loginUsername"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={config.mode === 'platform' ? '平台教师账号或本地管理员 admin' : '请输入教师用户名或 admin'}
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="loginPassword" className="block text-xs font-semibold text-slate-700 mb-1.5">
                密码
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="loginPassword"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入登录密码"
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                config.mode === 'platform' && config.ssoEnabled
                  ? 'bg-slate-900 hover:bg-slate-800 text-white'
                  : 'bg-blue-700 hover:bg-blue-800 text-white'
              }`}
            >
              {loading ? '正在验证登录...' : '登录'}
            </button>
          </form>

          {config.mode === 'platform' && (
            <p className="text-[11px] text-slate-500 leading-relaxed">
              说明：本系统仅允许平台教师（<code>teacher</code> / <code>subject_teacher</code>）与本地超级管理员（<code>admin</code>）登录；学生、家长及平台管理员账号将被拒绝。
            </p>
          )}

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            {config.mode === 'platform' || config.platformWebUrlConfigured ? (
              <>
                <span>还没有账号？</span>
                <a
                  href={config.platformWebUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-blue-700 hover:underline inline-flex items-center gap-1"
                >
                  <span>立即注册账号</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </>
            ) : (
              <>
                <span>还没有账号？</span>
                <Link href="/register" className="font-semibold text-blue-700 hover:underline">
                  立即注册账号
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
