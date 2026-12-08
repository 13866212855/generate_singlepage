'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { PublicAuthConfig } from '@/lib/auth/config';

export default function SsoPage() {
  const router = useRouter();
  const [status, setStatus] = useState<'verifying' | 'error'>('verifying');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [config, setConfig] = useState<PublicAuthConfig | null>(null);

  useEffect(() => {
    let active = true;
    const hash = window.location.hash || '';
    const match = hash.match(/[#&]t=([^&]+)/);
    const token = match ? decodeURIComponent(match[1]) : '';

    // Clear token from address bar immediately
    if (window.location.hash) {
      window.history.replaceState(null, '', '/sso');
    }

    fetch('/api/auth/config')
      .then((r) => r.json())
      .then((c: PublicAuthConfig) => {
        if (active) setConfig(c);
      })
      .catch(() => {});

    if (!token) {
      queueMicrotask(() => {
        if (active) {
          setStatus('error');
          setErrorMsg('未从个性化学习平台接收到有效登录凭证，请回到平台重新进入。');
        }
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
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || '单点登录核验失败');
        }
        if (active) {
          router.replace('/');
          router.refresh();
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setStatus('error');
          setErrorMsg(err instanceof Error ? err.message : '单点登录失败');
        }
      });

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">课点工坊 · 单点登录</h1>
        {status === 'verifying' ? (
          <p className="mt-3 text-sm text-slate-600">
            正在核验个性化学习平台登录身份并同步教师信息，请稍候...
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 text-left leading-relaxed">
              {errorMsg}
            </div>
            <div className="flex flex-col gap-2.5">
              {config?.platformWebUrl && (
                <a
                  href={config.platformWebUrl}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold"
                >
                  返回个性化学习平台
                </a>
              )}
              <Link
                href="/login"
                className="w-full py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold"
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
