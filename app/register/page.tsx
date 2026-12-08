'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ExternalLink, UserPlus } from 'lucide-react';
import type { PublicAuthConfig } from '@/lib/auth/config';

export default function RegisterPage() {
  const router = useRouter();
  const [config, setConfig] = useState<PublicAuthConfig | null>(null);
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !name.trim() || !password) {
      setError('请完整填写所有注册信息');
      return;
    }
    if (password !== confirmPassword) {
      setError('两次输入的密码不一致');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          name: name.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || '注册失败');
        return;
      }
      router.replace('/');
      router.refresh();
    } catch {
      setError('网络请求失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
        <div className="mb-6">
          <div className="text-xs font-semibold text-blue-700 mb-1">课点工坊 · 成员注册</div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">注册教师账号</h1>
        </div>

        {!config ? (
          <div className="py-10 text-center text-sm text-slate-500">正在加载注册配置...</div>
        ) : !config.registrationEnabled ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-950 leading-relaxed">
              当前系统已接入<strong>{config.platformName}</strong>，所有教师账号由平台统一注册与管理，本应用不开放本地注册。
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              请先前往{config.platformName}完成教师账号注册，然后直接通过平台入口或教师账号密码登录本系统（注：本应用仅限教师使用，学生与家长账号暂不可登录）。
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              {config.platformRegisterUrl && (
                <a
                  href={config.platformRegisterUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <span>前往{config.platformName}注册</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
              <Link
                href="/login"
                className="w-full py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>返回登录页</span>
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="regUsername" className="block text-xs font-semibold text-slate-700 mb-1">
                用户名（3～32 位字母/数字/下划线）
              </label>
              <input
                id="regUsername"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="例如：wanglaoshi"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="regName" className="block text-xs font-semibold text-slate-700 mb-1">
                教师姓名
              </label>
              <input
                id="regName"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如：王明"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="regPwd" className="block text-xs font-semibold text-slate-700 mb-1">
                登录密码（至少 6 位）
              </label>
              <input
                id="regPwd"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="设置密码"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="regPwd2" className="block text-xs font-semibold text-slate-700 mb-1">
                确认密码
              </label>
              <input
                id="regPwd2"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="再次输入密码"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <UserPlus className="w-4 h-4" />
              <span>{loading ? '正在注册...' : '完成注册并进入'}</span>
            </button>

            <div className="pt-2 text-center text-xs text-slate-600">
              已有账号？{' '}
              <Link href="/login" className="font-semibold text-blue-700 hover:underline">
                返回登录
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
