'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  GitMerge,
  Link2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type { PublicAuthConfig } from '@/lib/auth/config';
import type { SafeUser } from '@/lib/auth/session';

interface AdminUserRow extends SafeUser {
  demoCount: number;
  classes: Array<{ classId: string; className: string; relation: string }>;
}

interface AdminClassRow {
  id: string;
  name: string;
  grade_level: string | null;
  teacher_id: string | null;
  platform_class_id: number | null;
}

interface PlatformStatusData {
  authMode: 'local' | 'platform';
  platformBaseUrl: string;
  connection: {
    breakerOpen: boolean;
    consecutiveFailures: number;
    lastCheckAt: string | null;
    lastCheckOk: boolean | null;
    lastCheckError: string | null;
  };
  counts: {
    boundUsers: number;
    unboundUsers: number;
    alignedClasses: number;
    unalignedClasses: number;
  };
}

interface AlignCandidate {
  localClass: AdminClassRow;
  suggestedPlatformClassId: number | null;
}

interface PlatformClassOption {
  id: number;
  class_name: string;
  grade_level?: string;
}

export default function AdminPage() {
  const router = useRouter();
  const [config, setConfig] = useState<PublicAuthConfig | null>(null);
  const [currentUser, setCurrentUser] = useState<SafeUser | null>(null);
  const [tab, setTab] = useState<'members' | 'platform'>('members');

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [classes, setClasses] = useState<AdminClassRow[]>([]);
  const [platStatus, setPlatStatus] = useState<PlatformStatusData | null>(null);
  const [candidates, setCandidates] = useState<AlignCandidate[]>([]);
  const [platClasses, setPlatClasses] = useState<PlatformClassOption[]>([]);
  const [alignSelections, setAlignSelections] = useState<Record<string, string>>({});

  // Create teacher (local mode only)
  const [newUsername, setNewUsername] = useState('');
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'teacher' | 'admin'>('teacher');
  const [newClassName, setNewClassName] = useState('');
  const [newClassGrade, setNewClassGrade] = useState('高中');

  // Merge legacy -> mirror (platform mode)
  const [legacyUserId, setLegacyUserId] = useState('');
  const [mirrorUserId, setMirrorUserId] = useState('');

  const [checkResult, setCheckResult] = useState<string>('');
  const [notice, setNotice] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfgRes, meRes] = await Promise.all([
        fetch('/api/auth/config'),
        fetch('/api/auth/me'),
      ]);
      if (!meRes.ok) {
        router.replace('/login');
        return;
      }
      const cfg = (await cfgRes.json()) as PublicAuthConfig;
      const meData = (await meRes.json()) as { user: SafeUser };
      if (meData.user.role !== 'admin') {
        router.replace('/');
        return;
      }
      setConfig(cfg);
      setCurrentUser(meData.user);

      const [uRes, cRes, sRes] = await Promise.all([
        fetch('/api/admin/users'),
        fetch('/api/admin/classes'),
        fetch('/api/admin/platform/status'),
      ]);
      if (uRes.ok) {
        const uData = await uRes.json();
        setUsers(uData.users || []);
      }
      if (cRes.ok) {
        const cData = await cRes.json();
        setClasses(cData.classes || []);
      }
      if (sRes.ok) {
        const sData = (await sRes.json()) as PlatformStatusData;
        setPlatStatus(sData);
      }

      if (cfg.mode === 'platform') {
        const acRes = await fetch('/api/admin/platform/align-candidates');
        if (acRes.ok) {
          const acData = await acRes.json();
          setCandidates(acData.candidates || []);
          setPlatClasses(acData.platformClasses || []);
          const initialSel: Record<string, string> = {};
          for (const item of (acData.candidates || []) as AlignCandidate[]) {
            if (item.localClass.platform_class_id) {
              initialSel[item.localClass.id] = String(item.localClass.platform_class_id);
            } else if (item.suggestedPlatformClassId) {
              initialSel[item.localClass.id] = String(item.suggestedPlatformClassId);
            }
          }
          setAlignSelections(initialSel);
        }
      }
    } catch {
      setError('加载管理数据失败');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadAll();
    });
  }, [loadAll]);

  const handleToggleDisable = async (u: AdminUserRow) => {
    setError('');
    setNotice('');
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isDisabled: !u.isDisabled }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error || '操作失败');
      return;
    }
    setNotice(`${u.name}（${u.username}）已${u.isDisabled ? '启用' : '禁用'}`);
    loadAll();
  };

  const handleResetPassword = async (u: AdminUserRow) => {
    const pwd = window.prompt(`为「${u.name}」设置新密码（至少 6 位）：`);
    if (!pwd) return;
    setError('');
    setNotice('');
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword: pwd }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error || '重置失败');
      return;
    }
    setNotice(`已重置 ${u.name} 的密码（下次登录需改密）`);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: newUsername.trim(),
        name: newName.trim(),
        password: newPassword,
        role: newRole,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error || '创建失败');
      return;
    }
    setNewUsername('');
    setNewName('');
    setNewPassword('');
    setNotice('成员创建成功');
    loadAll();
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const res = await fetch('/api/admin/classes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newClassName.trim(),
        gradeLevel: newClassGrade,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error || '新建班级失败');
      return;
    }
    setNewClassName('');
    setNotice('班级创建成功');
    loadAll();
  };

  const handleCheckPlatform = async () => {
    setCheckResult('正在检测...');
    setError('');
    const res = await fetch('/api/admin/platform/check', { method: 'POST' });
    const data = await res.json();
    if (res.ok && data.ok) {
      setCheckResult(`连接正常（响应耗时 ${data.latencyMs}ms）`);
    } else {
      setCheckResult(`连接异常：${data.error || '不可达'}`);
    }
    loadAll();
  };

  const handleAlignClass = async (localClassId: string) => {
    const platId = Number(alignSelections[localClassId]);
    if (!platId) {
      setError('请先填写或选择对应的平台班级编号');
      return;
    }
    setError('');
    setNotice('');
    const res = await fetch('/api/admin/platform/align-class', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ localClassId, platformClassId: platId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error || '对齐失败');
      return;
    }
    setNotice('班级对齐成功');
    loadAll();
  };

  const handleMergeUsers = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const res = await fetch('/api/admin/platform/merge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        legacyUserId,
        platformUserIdLocal: mirrorUserId,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error || '合并失败');
      return;
    }
    setLegacyUserId('');
    setMirrorUserId('');
    setNotice(`已完成账号合并，保留账号「${data.user.name}」的全部历史教学演示数据`);
    loadAll();
  };

  const unboundTeachers = users.filter((u) => u.role === 'teacher' && u.platformUserId === null);
  const boundTeachers = users.filter((u) => u.role === 'teacher' && u.platformUserId !== null);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between gap-8">
        <Link href="/" className="text-lg font-bold text-slate-900 whitespace-nowrap shrink-0">
          课点工坊
        </Link>

        <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => setTab('members')}
            className={`cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'members' ? 'text-blue-700 font-semibold' : 'hover:text-slate-900'
            }`}
          >
            成员与班级
          </button>
          {config?.mode === 'platform' && (
            <button
              type="button"
              onClick={() => setTab('platform')}
              className={`cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'platform' ? 'text-blue-700 font-semibold' : 'hover:text-slate-900'
              }`}
            >
              平台对接与迁移
            </button>
          )}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            返回教研工作台
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">成员与平台管理</h1>
            <p className="text-sm text-slate-600 mt-1">
              当前管理员：{currentUser?.name || '...'} · 认证模式：
              {config?.mode === 'platform' ? '个性化学习平台统一认证（platform）' : '本地独立模式（local）'}
            </p>
          </div>
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            刷新数据
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">{error}</div>
        )}
        {notice && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">{notice}</div>
        )}

        {loading && !config ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
            正在加载管理控制台...
          </div>
        ) : tab === 'members' ? (
          <div className="space-y-6">
            {config && !config.memberManagement && (
              <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-sm text-blue-950 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <strong>平台统一维护模式</strong>：当前已开启个性化学习平台对接，新建教师、修改姓名、调班与重置密码均需前往平台操作，本地仅保留「启用 / 禁用」访问控制及「平台对接与迁移」工具。
                </div>
              </div>
            )}

            {/* Local-only creation forms */}
            {config?.memberManagement && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <form
                  onSubmit={handleCreateUser}
                  className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
                >
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-700" />
                    新建成员账号
                  </h2>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="用户名（英文/数字）"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      placeholder="真实姓名"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="password"
                      placeholder="初始密码（>=6位）"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as 'teacher' | 'admin')}
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="teacher">教师</option>
                      <option value="admin">管理员</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    创建成员
                  </button>
                </form>

                <form
                  onSubmit={handleCreateClass}
                  className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
                >
                  <h2 className="text-base font-bold text-slate-900">新建教研班级</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="班级名称（如：高一(2)班）"
                      value={newClassName}
                      onChange={(e) => setNewClassName(e.target.value)}
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      placeholder="学段/年级（如：高一）"
                      value={newClassGrade}
                      onChange={(e) => setNewClassGrade(e.target.value)}
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    添加班级
                  </button>
                </form>
              </div>
            )}

            {/* Members Table */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">成员列表（{users.length}）</h2>
                <span className="text-xs text-slate-500">共 {classes.length} 个班级记录</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-semibold">姓名 / 用户名</th>
                      <th className="px-4 py-3 font-semibold">角色</th>
                      <th className="px-4 py-3 font-semibold">平台绑定</th>
                      <th className="px-4 py-3 font-semibold">授课班级</th>
                      <th className="px-4 py-3 font-semibold tabular-nums">教学演示数</th>
                      <th className="px-4 py-3 font-semibold">状态</th>
                      <th className="px-4 py-3 font-semibold text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{u.name}</div>
                          <div className="text-xs text-slate-500 font-mono">{u.username}</div>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">
                          {u.role === 'admin' ? '超管' : '教师'}
                          {u.platformRole ? ` (${u.platformRole})` : ''}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {u.platformUserId ? (
                            <span className="text-emerald-700 font-medium">已绑定 #{u.platformUserId}</span>
                          ) : u.role === 'admin' ? (
                            <span className="text-slate-500">本地超管</span>
                          ) : (
                            <span className="text-amber-700 font-medium">未绑定旧号</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {u.classes.length === 0
                            ? '—'
                            : u.classes.map((c) => `${c.className}(${c.relation})`).join('、')}
                        </td>
                        <td className="px-4 py-3 text-xs tabular-nums">{u.demoCount}</td>
                        <td className="px-4 py-3 text-xs font-semibold">
                          {u.isDisabled ? (
                            <span className="text-red-700">已禁用</span>
                          ) : (
                            <span className="text-emerald-700">正常</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          {config?.memberManagement && u.role !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => handleResetPassword(u)}
                              className="px-2.5 py-1 text-xs rounded-md border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              重置密码
                            </button>
                          )}
                          {u.id !== currentUser?.id && (
                            <button
                              type="button"
                              onClick={() => handleToggleDisable(u)}
                              className={`px-2.5 py-1 text-xs rounded-md border cursor-pointer ${
                                u.isDisabled
                                  ? 'border-emerald-300 text-emerald-700 bg-emerald-50'
                                  : 'border-red-300 text-red-700 bg-red-50'
                              }`}
                            >
                              {u.isDisabled ? '启用' : '禁用'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* Platform Integration Tab */
          <div className="space-y-6">
            {/* Status & Health Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-blue-700" />
                  <h2 className="text-lg font-bold text-slate-900">平台对接状态</h2>
                </div>
                <button
                  type="button"
                  onClick={handleCheckPlatform}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
                >
                  检测平台连接
                </button>
              </div>

              {platStatus && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-xs text-slate-500">平台地址</div>
                    <div className="font-mono text-xs mt-1 break-all">{platStatus.platformBaseUrl}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-xs text-slate-500">熔断状态</div>
                    <div className="font-semibold mt-1">
                      {platStatus.connection.breakerOpen ? '熔断保护中' : '正常闭合'}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-xs text-slate-500">账号绑定情况</div>
                    <div className="font-semibold mt-1 tabular-nums">
                      已绑定 {platStatus.counts.boundUsers} / 未绑定 {platStatus.counts.unboundUsers}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-xs text-slate-500">班级对齐情况</div>
                    <div className="font-semibold mt-1 tabular-nums">
                      已对齐 {platStatus.counts.alignedClasses} / 未对齐 {platStatus.counts.unalignedClasses}
                    </div>
                  </div>
                </div>
              )}

              {checkResult && (
                <div className="p-3 rounded-xl bg-slate-100 text-xs font-medium text-slate-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-700" />
                  <span>{checkResult}</span>
                </div>
              )}
            </div>

            {/* Class Alignment */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Link2 className="w-5 h-5 text-blue-700" />
                <h2 className="text-lg font-bold text-slate-900">班级对齐（请先于教师登录前完成）</h2>
              </div>
              {candidates.length === 0 ? (
                <p className="text-sm text-slate-500">暂无需要对齐的本地班级。</p>
              ) : (
                <div className="space-y-2.5">
                  {candidates.map(({ localClass }) => (
                    <div
                      key={localClass.id}
                      className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {localClass.grade_level ? `${localClass.grade_level} ` : ''}
                          {localClass.name}
                        </div>
                        <div className="text-xs text-slate-500 font-mono">
                          本地 ID：{localClass.id}
                          {localClass.platform_class_id
                            ? ` · 已对齐平台班级 #${localClass.platform_class_id}`
                            : ' · 尚未对齐'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {platClasses.length > 0 ? (
                          <select
                            value={alignSelections[localClass.id] || ''}
                            onChange={(e) =>
                              setAlignSelections((prev) => ({
                                ...prev,
                                [localClass.id]: e.target.value,
                              }))
                            }
                            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                          >
                            <option value="">选择平台班级...</option>
                            {platClasses.map((pc) => (
                              <option key={pc.id} value={pc.id}>
                                #{pc.id} {pc.grade_level || ''} {pc.class_name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="number"
                            placeholder="平台班级 ID"
                            value={alignSelections[localClass.id] || ''}
                            onChange={(e) =>
                              setAlignSelections((prev) => ({
                                ...prev,
                                [localClass.id]: e.target.value,
                              }))
                            }
                            className="w-32 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => handleAlignClass(localClass.id)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                        >
                          保存对齐
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Merge Legacy Account */}
            <form
              onSubmit={handleMergeUsers}
              className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <GitMerge className="w-5 h-5 text-blue-700" />
                <h2 className="text-lg font-bold text-slate-900">继承旧账号（合并历史数据）</h2>
              </div>
              <p className="text-xs text-slate-600">
                若教师以前在本地建过账号且有历史教学演示作品，可通过此工具把未绑定的旧账号并入已绑定的平台账号中（事务迁移所有作品与关系并保留禁用状态）。
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    1. 选择未绑定的本地旧账号
                  </label>
                  <select
                    value={legacyUserId}
                    onChange={(e) => setLegacyUserId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">请选择旧账号...</option>
                    {unboundTeachers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}（{u.username} · {u.demoCount} 份作品）
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    2. 选择已绑定的平台账号
                  </label>
                  <select
                    value={mirrorUserId}
                    onChange={(e) => setMirrorUserId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">请选择已绑定平台账号...</option>
                    {boundTeachers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}（{u.username} · 平台#{u.platformUserId}）
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={!legacyUserId || !mirrorUserId}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white disabled:opacity-40 cursor-pointer"
              >
                执行事务合并
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
