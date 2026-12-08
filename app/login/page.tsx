'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Lock, User } from 'lucide-react';
import type { PublicAuthConfig } from '@/lib/auth/config';

export default function LoginPage() {
  const router = useRouter();
  const [config, setConfig] = useState<PublicAuthConfig | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/auth/config')
      .then((r) => r.json())
      .then((data: PublicAuthConfig) => {
        if (active) setConfig(data);
      })
      .catch(() => {
        if (active) {
          setConfig({
            mode: 'local',
            platformName: '个性化学习平台',
            platformWebUrl: '',
            platformRegisterUrl: '',
            ssoEnabled: false,
            ssoEntryUrl: '',
            studentDirectLogin: 'deny',
            registrationEnabled: true,
            memberManagement: true,
            allowedRoles: ['teacher', 'admin'],
          });
        }
      });

    // If already logged in, redirect to home
    fetch('/api/auth/me')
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
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || '登录失败，请检查账号或密码');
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

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
        <div className="mb-6">
          <div className="text-xs font-semibold text-blue-700 mb-1">课点工坊 · 教师单页互动教研室</div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">登录系统</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            本应用需登录后使用，支持自动保存您的个人教学演示作品库。
          </p>
        </div>

        {!config ? (
          <div className="py-10 text-center text-sm text-slate-500">正在加载认证配置...</div>
        ) : (
          <div className="space-y-5">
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
                    placeholder={config.mode === 'platform' ? '平台教师账号或本地管理员' : '请输入教师用户名'}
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

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              {config.registrationEnabled ? (
                <>
                  <span>还没有教师账号？</span>
                  <Link href="/register" className="font-semibold text-blue-700 hover:underline">
                    立即注册教师账号
                  </Link>
                </>
              ) : (
                <>
                  <span>账号由{config.platformName}统一管理</span>
                  <Link href="/register" className="font-semibold text-blue-700 hover:underline">
                    查看注册说明
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
