'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Code2,
  Download,
  FilePlus2,
  FolderClock,
  ImagePlus,
  KeyRound,
  LogOut,
  Maximize2,
  Monitor,
  Play,
  RefreshCw,
  Settings2,
  Share2,
  ShieldCheck,
  Smartphone,
  Square,
  Tablet,
  Trash2,
  User,
  Wand2,
  X,
} from 'lucide-react';
import {
  buildFullCopyablePrompt,
  buildRevisionCopyablePrompt,
  buildRevisionUserMessage,
  buildUserPromptMessage,
  extractHtmlFromResponse,
  GradeOption,
  InteractionLevel,
  SubjectOption,
  TEACHING_SYSTEM_PROMPT,
  TeacherFormState,
} from '@/lib/system-prompt';
import { generateDefaultObjectives, TOPIC_PRESETS } from '@/lib/presets';
import { THREE_VIEWS_SAMPLE_HTML } from '@/lib/sample-three-views';
import {
  AiProviderConfig,
  DEFAULT_AI_CONFIG,
  generateTeachingHtml,
  generateTeachingIllustration,
  ProviderProtocol,
} from '@/lib/ai-client';
import { buildStandaloneGeneratorHtml } from '@/lib/standalone-exporter';
import type { PublicAuthConfig } from '@/lib/auth/config';
import type { SafeUser } from '@/lib/auth/session';

type GeneratorMode = 'api' | 'prompt';
type PreviewDevice = 'desktop' | 'tablet' | 'mobile';
type PreviewStatus = 'sample' | 'ready' | 'generating' | 'blank' | 'error';

interface HistoryItem {
  id: string;
  title: string;
  subject: string;
  grade: string;
  createdAt: string;
  html: string;
}

interface GeneratorWorkspaceProps {
  initialUser: SafeUser;
  initialAuthConfig: PublicAuthConfig;
}

const LS_CONFIG = 'kd_studio_ai_config_v2';

const SUBJECTS: SubjectOption[] = [
  '语文',
  '数学',
  '英语',
  '物理',
  '化学',
  '生物',
  '历史',
  '地理',
  '政治',
  '通用技术',
  '信息技术',
  '其他',
];

const GRADES: GradeOption[] = [
  '小学低段（1-2年级）',
  '小学中段（3-4年级）',
  '小学高段（5-6年级）',
  '初中',
  '高中',
  '中职',
];

const QUICK_REVISIONS = [
  '把巩固练习再增加 2 道更贴近高考/中考难度的图形题',
  '把核心参数改成可拖拽滑块，并加上实时数值表',
  '把整体字号和按钮尺寸调大，更适合教室后排投屏',
  '补充 2 条学生最容易踩坑的易错点对比图解',
];

export default function GeneratorWorkspace({
  initialUser,
  initialAuthConfig,
}: GeneratorWorkspaceProps) {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<SafeUser>(initialUser);
  const [form, setForm] = useState<TeacherFormState>(TOPIC_PRESETS[0].form);
  const [activePresetId, setActivePresetId] = useState<string>('three-views');
  const [mode, setMode] = useState<GeneratorMode>('api');
  const [showMoreFields, setShowMoreFields] = useState<boolean>(false);

  // AI Config (defaults to built-in Agnes AI server proxy: agnes-2.5-flash & agnes-image-2.1-flash)
  const [aiConfig, setAiConfig] = useState<AiProviderConfig>(DEFAULT_AI_CONFIG);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [draftConfig, setDraftConfig] = useState<AiProviderConfig>(DEFAULT_AI_CONFIG);

  // Preview & Generation state
  const [previewHtml, setPreviewHtml] = useState<string>(THREE_VIEWS_SAMPLE_HTML);
  const [previewTitle, setPreviewTitle] = useState<string>('三视图');
  const [previewMeta, setPreviewMeta] = useState<string>('高中通用技术 · 官方高质量样板');
  const [previewStatus, setPreviewStatus] = useState<PreviewStatus>('sample');
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('desktop');

  const [genProgressText, setGenProgressText] = useState<string>('');
  const [genCharCount, setGenCharCount] = useState<number>(0);
  const [genError, setGenError] = useState<string>('');
  const [genNotice, setGenNotice] = useState<string>('');
  const abortRef = useRef<AbortController | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);

  // Prompt Factory state
  const [promptTab, setPromptTab] = useState<'full' | 'split'>('full');
  const [generatedPrompt, setGeneratedPrompt] = useState<string>('');
  const [pastedHtml, setPastedHtml] = useState<string>('');
  const [pasteError, setPasteError] = useState<string>('');

  // Revision & AI Image Illustration state
  const [revisionInput, setRevisionInput] = useState<string>('');
  const [revisionPromptOutput, setRevisionPromptOutput] = useState<string>('');
  const [imagePanelOpen, setImagePanelOpen] = useState<boolean>(false);
  const [imagePrompt, setImagePrompt] = useState<string>('');
  const [imageLoading, setImageLoading] = useState<boolean>(false);
  const [generatedImageDataUrl, setGeneratedImageDataUrl] = useState<string>('');

  // History & System Prompt modal
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [specOpen, setSpecOpen] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string>('');

  // Account & Change Password modal
  const [passwordOpen, setPasswordOpen] = useState<boolean>(false);
  const [oldPassword, setOldPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [passwordError, setPasswordError] = useState<string>('');
  const [passwordLoading, setPasswordLoading] = useState<boolean>(false);

  // Hydrate AI config from localStorage and server demo history from /api/demos
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const savedCfg = localStorage.getItem(LS_CONFIG);
        if (savedCfg) {
          const parsedCfg = JSON.parse(savedCfg) as Partial<AiProviderConfig>;
          if (parsedCfg.apiKey === 'sk-vWM7RHG5n7bljBNi3GgHfygxqiKlUYrPWZLLSUByIGm4BiM9') {
            parsedCfg.apiKey = '';
          }
          setAiConfig({ ...DEFAULT_AI_CONFIG, ...parsedCfg });
        }
      } catch {
        // Ignore storage errors
      }
    });

    fetch('/api/demos')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { demos?: HistoryItem[] } | null) => {
        if (active && data && Array.isArray(data.demos)) {
          setHistory(data.demos);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const copyWithFeedback = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? '' : prev));
      }, 2000);
    } catch {
      setGenError('剪贴板写入失败，请手动选中文本复制。');
    }
  };

  const formatHistoryTime = (isoOrDisplay: string) => {
    const d = new Date(isoOrDisplay);
    if (Number.isNaN(d.getTime())) return isoOrDisplay;
    return d.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const pushHistory = (title: string, subject: string, grade: string, html: string) => {
    const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const optimisticItem: HistoryItem = {
      id: tempId,
      title,
      subject,
      grade,
      createdAt: new Date().toISOString(),
      html,
    };
    setHistory((prev) => [optimisticItem, ...prev].slice(0, 30));

    fetch('/api/demos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, subject, grade, html }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { demo?: HistoryItem } | null) => {
        if (data?.demo) {
          const savedDemo = data.demo;
          setHistory((prev) =>
            prev.map((item) => (item.id === tempId ? savedDemo : item))
          );
        }
      })
      .catch(() => {});
  };

  const deleteHistoryItem = async (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    if (!id.startsWith('temp_')) {
      try {
        await fetch(`/api/demos/${encodeURIComponent(id)}`, { method: 'DELETE' });
      } catch {
        // Ignore network errors on delete
      }
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore
    }
    router.replace('/login');
    router.refresh();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    if (!oldPassword || !newPassword) {
      setPasswordError('请输入原密码和新密码');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('新密码长度至少为 6 位');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('两次输入的新密码不一致');
      return;
    }

    setPasswordLoading(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordError(data?.error || '密码修改失败');
        return;
      }
      setCurrentUser((u) => ({ ...u, mustChangePassword: false }));
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordOpen(false);
      setGenNotice(data?.message || '密码修改成功');
    } catch {
      setPasswordError('网络请求失败，请稍后重试');
    } finally {
      setPasswordLoading(false);
    }
  };

  const applyPreset = (presetId: string) => {
    const found = TOPIC_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(presetId);
    setForm({ ...found.form });
    setGenError('');
    setGenNotice('');
    setRevisionPromptOutput('');
  };

  const loadThreeViewsSample = () => {
    const tv = TOPIC_PRESETS[0];
    setActivePresetId(tv.id);
    setForm({ ...tv.form });
    setPreviewHtml(THREE_VIEWS_SAMPLE_HTML);
    setPreviewTitle('三视图');
    setPreviewMeta('高中通用技术 · 官方高质量样板');
    setPreviewStatus('sample');
    setGenError('');
    setGenNotice('已载入「三视图」官方样板，可直接在右侧拖动 3D 模型与测试打孔演示。');
  };

  const openSettings = () => {
    setDraftConfig({ ...aiConfig });
    setSettingsOpen(true);
  };

  const saveSettings = () => {
    const cleaned: AiProviderConfig = {
      protocol: draftConfig.protocol,
      baseUrl: draftConfig.baseUrl.trim() || DEFAULT_AI_CONFIG.baseUrl,
      apiKey: draftConfig.apiKey.trim(),
      textModel:
        draftConfig.textModel.trim() ||
        (draftConfig.protocol === 'gemini' ? 'gemini-2.5-flash' : DEFAULT_AI_CONFIG.textModel),
      imageModel: draftConfig.imageModel.trim() || DEFAULT_AI_CONFIG.imageModel,
    };
    setAiConfig(cleaned);
    try {
      localStorage.setItem(LS_CONFIG, JSON.stringify(cleaned));
    } catch {
      // Ignore
    }
    setSettingsOpen(false);
    setGenNotice(`模型配置已更新：当前使用 ${cleaned.textModel}。`);
  };

  const resetDefaultSettings = () => {
    setDraftConfig({ ...DEFAULT_AI_CONFIG });
  };

  const handleGenerate = async () => {
    if (!form.topic.trim()) {
      setGenError('请先填写「知识点名称」。');
      return;
    }
    if (aiConfig.protocol === 'gemini' && !aiConfig.apiKey.trim()) {
      setGenError('当前选择的是 Google Gemini 原生直连模式，请在「模型设置」中填写 Gemini API Key，或切回默认 Agnes AI。');
      return;
    }

    setGenError('');
    setGenNotice('');
    setPreviewStatus('generating');
    setGenCharCount(0);
    setGenProgressText(`正在连接 ${aiConfig.textModel}...`);
    setRevisionPromptOutput('');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await generateTeachingHtml({
        config: aiConfig,
        systemInstruction: TEACHING_SYSTEM_PROMPT,
        userPrompt: buildUserPromptMessage(form),
        signal: controller.signal,
        onProgress: ({ charCount, statusText }) => {
          setGenCharCount(charCount);
          setGenProgressText(statusText);
        },
      });

      setPreviewHtml(result.html);
      setPreviewTitle(form.topic.trim());
      setPreviewMeta(`${form.grade}${form.subject} · ${aiConfig.textModel} 生成`);
      setPreviewStatus('ready');
      pushHistory(form.topic.trim(), form.subject, form.grade, result.html);

      if (result.wasTruncated) {
        setGenNotice(
          `已自动续写 ${result.continuationCount} 次，但页面尾部仍可能不完整，可在下方「二次修改」输入“补全结尾并确保练习完整”。`
        );
      } else if (result.continuationCount > 0) {
        setGenNotice(`生成完成（自动续写 ${result.continuationCount} 次后完整闭合），已保存到本地历史记录。`);
      } else {
        setGenNotice('生成完成！可立即在右侧体验交互、下载 .html 或发给学生。');
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setPreviewStatus(previewHtml ? 'ready' : 'blank');
        setGenNotice('已停止生成。');
        return;
      }
      const message = err instanceof Error ? err.message : '生成过程发生未知错误';
      setGenError(message);
      setPreviewStatus(previewHtml ? 'ready' : 'error');
    } finally {
      abortRef.current = null;
    }
  };

  const handleStopGeneration = () => {
    abortRef.current?.abort();
  };

  const handleBuildPrompt = () => {
    if (!form.topic.trim()) {
      setGenError('请先填写「知识点名称」再生成提示词。');
      return;
    }
    setGenError('');
    const prompt = buildFullCopyablePrompt(form);
    setGeneratedPrompt(prompt);
  };

  const handlePreviewPastedHtml = () => {
    setPasteError('');
    const cleaned = extractHtmlFromResponse(pastedHtml);
    if (!cleaned || cleaned.length < 120 || !/<html|<body|<!doctype/i.test(cleaned)) {
      setPasteError('未能识别到有效的 HTML 页面代码，请确认粘贴了包含 <!DOCTYPE html> 或 <html> 的完整源码。');
      return;
    }
    const title = form.topic.trim() || '外部导入教学演示';
    setPreviewHtml(cleaned);
    setPreviewTitle(title);
    setPreviewMeta(`${form.grade}${form.subject} · 外部模型导入`);
    setPreviewStatus('ready');
    pushHistory(title, form.subject, form.grade, cleaned);
    setGenNotice('外部 HTML 解析成功，已载入右侧预览区并存入历史记录。');
  };

  const handleRevision = async (customInstruction?: string) => {
    const ins = (customInstruction ?? revisionInput).trim();
    if (!ins) return;
    if (!previewHtml) {
      setGenError('当前预览区为空，请先生成或载入一个教学演示后再进行二次修改。');
      return;
    }

    if (mode === 'prompt' || (aiConfig.protocol === 'gemini' && !aiConfig.apiKey.trim())) {
      const revPrompt = buildRevisionCopyablePrompt(previewHtml, ins);
      setRevisionPromptOutput(revPrompt);
      setMode('prompt');
      setGenNotice('已为你生成「二次修改专用提示词」，点击复制并发送给任意大模型，再把新 HTML 粘贴回来即可。');
      return;
    }

    setGenError('');
    setGenNotice('');
    setPreviewStatus('generating');
    setGenCharCount(0);
    setGenProgressText(`正在调用 ${aiConfig.textModel} 增量升级教学演示...`);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await generateTeachingHtml({
        config: aiConfig,
        systemInstruction: TEACHING_SYSTEM_PROMPT,
        userPrompt: buildRevisionUserMessage(previewHtml, ins),
        signal: controller.signal,
        onProgress: ({ charCount, statusText }) => {
          setGenCharCount(charCount);
          setGenProgressText(statusText);
        },
      });
      setPreviewHtml(result.html);
      setPreviewMeta(`${form.grade}${form.subject} · ${aiConfig.textModel} 增量修改`);
      setPreviewStatus('ready');
      setRevisionInput('');
      pushHistory(`${previewTitle}（修改）`, form.subject, form.grade, result.html);
      setGenNotice(`已按「${ins}」完成增量修改！`);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setPreviewStatus('ready');
        setGenNotice('已取消修改。');
        return;
      }
      const message = err instanceof Error ? err.message : '修改失败';
      setGenError(message);
      setPreviewStatus('ready');
    } finally {
      abortRef.current = null;
    }
  };

  const handleGenerateIllustration = async () => {
    const prompt =
      imagePrompt.trim() ||
      `Clean educational textbook diagram illustrating ${form.topic || 'science concept'}, crisp labeled schematic style, white background, high clarity for classroom projector`;
    setImageLoading(true);
    setGenError('');
    try {
      const res = await generateTeachingIllustration(aiConfig, prompt);
      setGeneratedImageDataUrl(res.dataUrl);
      setGenNotice(`教学配图生成成功（使用 ${res.model}），可点击「嵌入当前教学页」将其离线内联插入。`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '配图生成失败';
      setGenError(msg);
    } finally {
      setImageLoading(false);
    }
  };

  const handleEmbedIllustrationIntoHtml = () => {
    if (!generatedImageDataUrl || !previewHtml) return;
    const figureBlock = `
<section class="card" style="background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;padding:24px;margin-top:20px;">
  <h2 style="margin:0 0 12px;font-size:20px;font-weight:700;padding-left:12px;border-left:5px solid #1e40af;">补充教学图解（${(form.topic || previewTitle).replace(/</g, '&lt;')}）</h2>
  <div style="text-align:center;">
    <img src="${generatedImageDataUrl}" alt="${(form.topic || previewTitle).replace(/"/g, '&quot;')}教学示意图" style="max-width:100%;max-height:420px;border-radius:12px;border:1px solid #e2e8f0;" />
  </div>
</section>`;

    let updated = previewHtml;
    if (/<\/main>/i.test(updated)) {
      updated = updated.replace(/<\/main>/i, `${figureBlock}\n</main>`);
    } else if (/<\/body>/i.test(updated)) {
      updated = updated.replace(/<\/body>/i, `${figureBlock}\n</body>`);
    } else {
      updated += figureBlock;
    }
    setPreviewHtml(updated);
    setPreviewMeta(`${form.grade}${form.subject} · 已嵌入教学图解（离线可用）`);
    pushHistory(`${previewTitle}（含配图）`, form.subject, form.grade, updated);
    setGenNotice('已将教学图解内联嵌入到当前单页 HTML 中（离线双击打开依然可见）。');
  };

  const handleDownloadTeachingHtml = () => {
    if (!previewHtml) return;
    const safeName = (previewTitle || '教学演示').replace(/[\\/:*?"<>|]/g, '_');
    const blob = new Blob([previewHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadStandaloneGenerator = () => {
    const html = buildStandaloneGeneratorHtml();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '课点工坊-知识点单页教学演示生成器.html';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleNewBlank = () => {
    setActivePresetId('');
    setForm({
      topic: '',
      subject: form.subject,
      grade: form.grade,
      curriculumNotes: '',
      objectives: '',
      interactionLevel: '实验室级',
      includeQuiz: true,
      includeStepAnimation: true,
      allowCanvas3D: true,
      keyDifficulty: '',
    });
    setPreviewHtml('');
    setPreviewTitle('空白页');
    setPreviewMeta('待生成');
    setPreviewStatus('blank');
    setGenError('');
    setGenNotice('已新开空白页，原有历史记录仍完整保留在「历史记录」中。');
    setGeneratedPrompt('');
    setPastedHtml('');
    setRevisionPromptOutput('');
  };

  const handleFullscreen = () => {
    const el = stageContainerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  };

  const shareMessage = `老师发给你一份「${previewTitle || '本课知识点'}」单页互动教学演示。请下载附件后直接用手机或电脑浏览器打开即可学习与动手操作，无需安装任何软件或登录。`;

  const previewWidthClass =
    previewDevice === 'desktop'
      ? 'w-full'
      : previewDevice === 'tablet'
      ? 'w-[768px] max-w-full mx-auto'
      : 'w-[390px] max-w-full mx-auto';

  const statusText =
    previewStatus === 'generating'
      ? '生成中'
      : previewStatus === 'sample'
      ? '官方样板预览'
      : previewStatus === 'ready'
      ? '可预览 · 可下载'
      : previewStatus === 'error'
      ? '生成失败'
      : '空白页';

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] text-slate-900">
      {/* Top Bar: Strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between gap-8">
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            loadThreeViewsSample();
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          课点工坊
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={loadThreeViewsSample}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            三视图样板
          </button>
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            我的作品 ({history.length})
          </button>
          <button
            type="button"
            onClick={() => setSpecOpen(true)}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            教学设计规范
          </button>
          <button
            type="button"
            onClick={handleDownloadStandaloneGenerator}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            下载离线版
          </button>
          <Link
            href="/open/docs"
            className="hover:text-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            开放嵌入 / API
          </Link>
          {currentUser.role === 'admin' && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-semibold whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-4 h-4" />
              成员与平台管理
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openSettings}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline truncate max-w-[140px]">模型 · {aiConfig.textModel}</span>
            <span className="sm:hidden">模型</span>
          </button>

          <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 whitespace-nowrap max-w-[120px] truncate">
              <User className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              {currentUser.name}
            </span>
            <button
              type="button"
              onClick={() => {
                setPasswordError('');
                setPasswordOpen(true);
              }}
              title="修改密码"
              className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="退出登录"
              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Initial Password Change Reminder */}
      {currentUser.mustChangePassword && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>当前账号仍在使用系统初始密码，为了保障作品库与管理安全，请尽快修改登录密码。</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setPasswordError('');
                setPasswordOpen(true);
              }}
              className="px-3 py-1 font-semibold bg-amber-700 hover:bg-amber-800 text-white rounded-md cursor-pointer"
            >
              立即修改密码
            </button>
          </div>
        </div>
      )}

      {/* Hero / Value Proposition Strip */}
      <section className="max-w-[1440px] w-full mx-auto px-6 pt-5 pb-3">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
              知识点单页教学演示生成器
            </h1>
            <p className="mt-1 text-sm text-slate-600 max-w-3xl">
              面向中小学、中职与高中教师。输入一个知识点，自动生成包含「概念建立、定制交互实验室、规律口诀、易错剖析与即时练习」的独立 HTML 网页。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-700 shrink-0">
            <span>一页讲透 · 单文件可传播</span>
            <span aria-hidden="true" className="text-slate-300">/</span>
            <span>离线可开 · 教室投影自适应</span>
            <span aria-hidden="true" className="text-slate-300">/</span>
            <span>定制交互 · 动手即懂原理</span>
          </div>
        </div>
      </section>

      {/* Mobile quick links */}
      <div className="flex md:hidden items-center gap-4 px-6 py-2 text-xs font-medium text-slate-600 overflow-x-auto">
        <button type="button" onClick={loadThreeViewsSample} className="whitespace-nowrap shrink-0 underline">
          三视图样板
        </button>
        <button type="button" onClick={() => setHistoryOpen(true)} className="whitespace-nowrap shrink-0 underline tabular-nums">
          作品 ({history.length})
        </button>
        <button type="button" onClick={() => setSpecOpen(true)} className="whitespace-nowrap shrink-0 underline">
          教学规范
        </button>
        <button type="button" onClick={handleDownloadStandaloneGenerator} className="whitespace-nowrap shrink-0 underline">
          离线版
        </button>
        <Link href="/open/docs" className="whitespace-nowrap shrink-0 underline">
          开放嵌入
        </Link>
        {currentUser.role === 'admin' && (
          <Link href="/admin" className="whitespace-nowrap shrink-0 underline text-blue-700 font-semibold">
            成员与平台管理
          </Link>
        )}
      </div>

      {/* Main Split Workspace */}
      <main className="max-w-[1440px] w-full mx-auto px-6 py-4 grid grid-cols-1 lg:grid-cols-[440px_1fr] gap-6 items-start flex-1">
        {/* Left: Teacher Input & Generator Modes */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5">
          {/* Example Presets */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-600">学科示例一键填充（共 {TOPIC_PRESETS.length} 个）</span>
              <button
                type="button"
                onClick={loadThreeViewsSample}
                className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer whitespace-nowrap"
              >
                预览三视图样板
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TOPIC_PRESETS.map((preset) => {
                const active = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-blue-50 border-blue-300 text-blue-800 font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {preset.badge} · {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dual Mode Segmented Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl mb-4" role="tablist" aria-label="生成模式切换">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'api'}
              onClick={() => setMode('api')}
              className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'api' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              一键生成（{aiConfig.textModel}）
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'prompt'}
              onClick={() => {
                setMode('prompt');
                if (form.topic.trim()) {
                  setGeneratedPrompt(buildFullCopyablePrompt(form));
                }
              }}
              className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'prompt' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              提示词工厂（导出提示词）
            </button>
          </div>

          {/* Teacher Form */}
          <div className="space-y-3.5">
            <div>
              <label htmlFor="topicInput" className="block text-xs font-semibold text-slate-700 mb-1">
                知识点名称 <span className="text-red-600">*</span>
              </label>
              <input
                id="topicInput"
                type="text"
                value={form.topic}
                onChange={(e) => setForm((f) => ({ ...f, topic: e.target.value }))}
                placeholder="例如：三视图、二次函数的图象与性质、光合作用"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="subjectSelect" className="block text-xs font-semibold text-slate-700 mb-1">
                  学科
                </label>
                <select
                  id="subjectSelect"
                  value={form.subject}
                  onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value as SubjectOption }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="gradeSelect" className="block text-xs font-semibold text-slate-700 mb-1">
                  学段年级
                </label>
                <select
                  id="gradeSelect"
                  value={form.grade}
                  onChange={(e) => setForm((f) => ({ ...f, grade: e.target.value as GradeOption }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="difficultyInput" className="block text-xs font-semibold text-slate-700 mb-1">
                特别想讲清楚的难点（选填）
              </label>
              <input
                id="difficultyInput"
                type="text"
                value={form.keyDifficulty}
                onChange={(e) => setForm((f) => ({ ...f, keyDifficulty: e.target.value }))}
                placeholder="例如：虚线是怎么来的；为什么函数向左平移要加"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">互动强度</span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {(['讲解为主', '标准互动', '实验室级'] as InteractionLevel[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, interactionLevel: level }))}
                    className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      form.interactionLevel === level
                        ? 'bg-white text-blue-800 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-2 pt-0.5 text-xs font-medium text-slate-700">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.includeQuiz}
                  onChange={(e) => setForm((f) => ({ ...f, includeQuiz: e.target.checked }))}
                  className="w-4 h-4 accent-blue-700 rounded"
                />
                包含巩固练习
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.includeStepAnimation}
                  onChange={(e) => setForm((f) => ({ ...f, includeStepAnimation: e.target.checked }))}
                  className="w-4 h-4 accent-blue-700 rounded"
                />
                需要步骤动画
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.allowCanvas3D}
                  onChange={(e) => setForm((f) => ({ ...f, allowCanvas3D: e.target.checked }))}
                  className="w-4 h-4 accent-blue-700 rounded"
                />
                允许 3D / Canvas
              </label>
            </div>

            <div className="border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={() => setShowMoreFields((v) => !v)}
                className="flex items-center justify-between w-full text-xs font-semibold text-slate-600 hover:text-slate-900 py-1 cursor-pointer"
              >
                <span>课时目标与课标补充（选填，不填可自动生成）</span>
                {showMoreFields ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showMoreFields && (
                <div className="mt-2.5 space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="objectivesInput" className="text-xs font-semibold text-slate-700">
                        课时目标（2～4 条）
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            objectives: generateDefaultObjectives(f.topic, f.subject, f.grade),
                          }))
                        }
                        className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                      >
                        自动填充目标
                      </button>
                    </div>
                    <textarea
                      id="objectivesInput"
                      rows={3}
                      value={form.objectives}
                      onChange={(e) => setForm((f) => ({ ...f, objectives: e.target.value }))}
                      placeholder="1. 理解核心概念...&#10;2. 能在实验室观察规律..."
                      className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="curriculumInput" className="block text-xs font-semibold text-slate-700 mb-1">
                      课标或教材补充（粘贴几句即可）
                    </label>
                    <textarea
                      id="curriculumInput"
                      rows={2}
                      value={form.curriculumNotes}
                      onChange={(e) => setForm((f) => ({ ...f, curriculumNotes: e.target.value }))}
                      placeholder="粘贴人教版/苏教版教材原文或课标要求..."
                      className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mode A: Direct AI Generation Actions */}
          {mode === 'api' ? (
            <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
              {previewStatus === 'generating' ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-blue-800">
                    <span>{genProgressText}</span>
                    <span className="font-mono tabular-nums">{genCharCount.toLocaleString()} 字符</span>
                  </div>
                  <div className="w-full h-2 bg-blue-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-700 transition-all duration-300"
                      style={{ width: `${Math.min(96, Math.max(12, Math.round(genCharCount / 180)))}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleStopGeneration}
                    className="w-full py-2.5 px-4 rounded-xl border border-red-300 bg-red-50 text-red-700 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-red-100 transition-colors cursor-pointer"
                  >
                    <Square className="w-4 h-4 fill-current" />
                    停止生成
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleGenerate}
                  className="w-full py-3 px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
                >
                  <Wand2 className="w-4 h-4" />
                  <span>一键生成单页教学演示</span>
                </button>
              )}

              <div className="text-xs text-slate-500 flex items-center justify-between">
                <span>
                  默认引擎：{aiConfig.textModel} · 配图：{aiConfig.imageModel}
                </span>
                <button
                  type="button"
                  onClick={openSettings}
                  className="font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  切换模型
                </button>
              </div>
            </div>
          ) : (
            /* Mode B: Prompt Factory */
            <div className="mt-5 pt-4 border-t border-slate-100 space-y-3.5">
              <button
                type="button"
                onClick={handleBuildPrompt}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Code2 className="w-4 h-4" />
                生成高质量提示词（含完整教研规范）
              </button>

              {generatedPrompt && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                      <button
                        type="button"
                        onClick={() => setPromptTab('full')}
                        className={`px-2 py-0.5 rounded cursor-pointer ${
                          promptTab === 'full' ? 'bg-blue-100 text-blue-800' : 'text-slate-500'
                        }`}
                      >
                        完整合并版
                      </button>
                      <button
                        type="button"
                        onClick={() => setPromptTab('split')}
                        className={`px-2 py-0.5 rounded cursor-pointer ${
                          promptTab === 'split' ? 'bg-blue-100 text-blue-800' : 'text-slate-500'
                        }`}
                      >
                        仅本次任务模板
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyWithFeedback(
                          'prompt',
                          promptTab === 'full' ? generatedPrompt : buildUserPromptMessage(form)
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                    >
                      {copiedId === 'prompt' ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
                      {copiedId === 'prompt' ? '已复制' : '一键复制'}
                    </button>
                  </div>
                  <textarea
                    readOnly
                    rows={5}
                    value={promptTab === 'full' ? generatedPrompt : buildUserPromptMessage(form)}
                    className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg clean-scroll text-slate-700"
                  />
                </div>
              )}

              <div className="space-y-2 pt-1">
                <label htmlFor="pasteBackHtml" className="block text-xs font-semibold text-slate-700">
                  把外部模型（AI Studio / DeepSeek / Claude）返回的 HTML 粘贴回来：
                </label>
                <textarea
                  id="pasteBackHtml"
                  rows={4}
                  value={pastedHtml}
                  onChange={(e) => setPastedHtml(e.target.value)}
                  placeholder="粘贴完整 HTML 代码（包含 ```html 围栏也可自动识别剥离）..."
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg clean-scroll focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
                {pasteError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                    {pasteError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handlePreviewPastedHtml}
                  className="w-full py-2 px-4 rounded-xl border border-slate-300 bg-white hover:border-blue-600 hover:text-blue-700 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  解析 HTML 并立即在右侧预览 / 下载
                </button>
              </div>
            </div>
          )}

          {/* Error & Notice Banners */}
          {genError && (
            <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
              <strong className="block mb-0.5">发生错误</strong>
              {genError}
            </div>
          )}
          {genNotice && !genError && (
            <div className="mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 leading-relaxed">
              {genNotice}
            </div>
          )}
        </section>

        {/* Right: Preview Stage & Post-Generation Toolkit */}
        <section className="bg-white border border-slate-200 rounded-2xl p-4 lg:p-5 flex flex-col">
          {/* Preview Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-200">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 truncate">
                <span className="truncate">{previewTitle || '空白页'}</span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span
                  className={`text-xs font-semibold whitespace-nowrap ${
                    previewStatus === 'error'
                      ? 'text-red-700'
                      : previewStatus === 'generating'
                      ? 'text-blue-700'
                      : previewStatus === 'blank'
                      ? 'text-slate-500'
                      : 'text-emerald-700'
                  }`}
                >
                  {statusText}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5 truncate">{previewMeta}</div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="hidden sm:flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  title="教室大屏 / 电脑视图"
                  className={`p-1.5 rounded-md cursor-pointer ${
                    previewDevice === 'desktop' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('tablet')}
                  title="平板视图"
                  className={`p-1.5 rounded-md cursor-pointer ${
                    previewDevice === 'tablet' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Tablet className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  title="手机视图"
                  className={`p-1.5 rounded-md cursor-pointer ${
                    previewDevice === 'mobile' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setImagePanelOpen((v) => !v)}
                disabled={!previewHtml}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border disabled:opacity-40 cursor-pointer whitespace-nowrap ${
                  imagePanelOpen
                    ? 'bg-blue-50 border-blue-300 text-blue-800'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-700'
                }`}
              >
                <ImagePlus className="w-3.5 h-3.5" />
                AI 配图
              </button>

              <button
                type="button"
                onClick={handleFullscreen}
                disabled={!previewHtml}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-slate-400 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                全屏投屏
              </button>

              <button
                type="button"
                onClick={handleDownloadTeachingHtml}
                disabled={!previewHtml}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                下载 .html
              </button>

              <button
                type="button"
                onClick={() => copyWithFeedback('html', previewHtml)}
                disabled={!previewHtml}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-700 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                {copiedId === 'html' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
                {copiedId === 'html' ? '已复制源码' : '复制源码'}
              </button>

              <button
                type="button"
                onClick={() => copyWithFeedback('share', shareMessage)}
                disabled={!previewHtml}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-700 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                {copiedId === 'share' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
                {copiedId === 'share' ? '已复制说明' : '复制分享说明'}
              </button>

              <button
                type="button"
                onClick={handleNewBlank}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                新开空白页
              </button>
            </div>
          </div>

          {/* Optional AI Teaching Illustration Generator Panel (agnes-image-2.1-flash) */}
          {imagePanelOpen && (
            <div className="mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  生成教学示意图（使用 {aiConfig.imageModel}，内联编码后离线可用）
                </span>
                <button
                  type="button"
                  onClick={() => setImagePanelOpen(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={imagePrompt}
                  onChange={(e) => setImagePrompt(e.target.value)}
                  placeholder={`描述配图内容（留空则自动根据「${form.topic || previewTitle}」生成教学示意图）`}
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <button
                  type="button"
                  disabled={imageLoading}
                  onClick={handleGenerateIllustration}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-800 text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {imageLoading ? '绘图中...' : '生成配图'}
                </button>
              </div>
              {generatedImageDataUrl && (
                <div className="flex items-center gap-3 pt-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={generatedImageDataUrl}
                    alt="生成的教学示意图预览"
                    className="w-20 h-20 object-cover rounded-lg border border-slate-200 bg-white shrink-0"
                  />
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-600">已转为离线内联图片，可直接嵌入当前单页演示中。</div>
                    <button
                      type="button"
                      onClick={handleEmbedIllustrationIntoHtml}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                    >
                      嵌入当前教学页
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Interactive Iframe Viewport */}
          <div
            ref={stageContainerRef}
            className="mt-3.5 bg-slate-100 rounded-xl border border-slate-200 p-2 sm:p-3 overflow-hidden"
          >
            {previewHtml ? (
              <div className={`${previewWidthClass} transition-all duration-200 bg-white rounded-lg overflow-hidden shadow-sm border border-slate-200`}>
                <iframe
                  title={previewTitle || '教学演示预览'}
                  srcDoc={previewHtml}
                  sandbox="allow-scripts"
                  className="w-full h-[640px] lg:h-[700px] block bg-white"
                />
              </div>
            ) : (
              <div className="h-[520px] flex flex-col items-center justify-center text-center px-6">
                <BookOpen className="w-10 h-10 text-slate-300 mb-3" />
                <h3 className="text-base font-semibold text-slate-700">当前为空白教学预览区</h3>
                <p className="mt-1 text-xs text-slate-500 max-w-md leading-relaxed">
                  在左侧输入任意知识点并点击「一键生成」，或切换到「提示词工厂」粘贴外部大模型返回的 HTML。也可以点右上角载入「三视图」样板。
                </p>
                <button
                  type="button"
                  onClick={loadThreeViewsSample}
                  className="mt-4 px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 cursor-pointer"
                >
                  载入「三视图」官方样板体验
                </button>
              </div>
            )}
          </div>

          {/* Incremental Revision Bar */}
          <div className="mt-4 pt-3.5 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-slate-700">二次修改 / 增量优化（保留已有结构，针对性调整）</span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_REVISIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={!previewHtml || previewStatus === 'generating'}
                    onClick={() => setRevisionInput(q)}
                    className="px-2.5 py-1 text-xs rounded-md bg-slate-50 border border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-700 disabled:opacity-40 cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={revisionInput}
                onChange={(e) => setRevisionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleRevision();
                  }
                }}
                placeholder="输入修改意见，如：把练习再出 2 道更难的 / 把交互改成可拖动滑块..."
                className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <button
                type="button"
                disabled={!revisionInput.trim() || !previewHtml || previewStatus === 'generating'}
                onClick={() => handleRevision()}
                className="px-4 py-2 text-sm font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-white disabled:opacity-40 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {mode === 'prompt' || (aiConfig.protocol === 'gemini' && !aiConfig.apiKey)
                    ? '生成修改提示词'
                    : '增量修改'}
                </span>
              </button>
            </div>

            {revisionPromptOutput && (
              <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">已生成二次修改提示词</span>
                  <button
                    type="button"
                    onClick={() => copyWithFeedback('revPrompt', revisionPromptOutput)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    {copiedId === 'revPrompt' ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
                    {copiedId === 'revPrompt' ? '已复制' : '复制修改提示词'}
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={3}
                  value={revisionPromptOutput}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg clean-scroll"
                />
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="max-w-[1440px] w-full mx-auto px-6 py-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80">
        <span>课点工坊 · 生成的 HTML 单文件支持微信 / QQ / U 盘传播，学生双击即可在浏览器离线学习。</span>
        <span>
          当前账号：{currentUser.name}（{currentUser.role === 'admin' ? '管理员' : '教师'}）· 作品历史自动同步至服务端工作区
        </span>
      </footer>

      {/* Model Settings Modal */}
      <AnimatePresence>
        {settingsOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
            onClick={() => setSettingsOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.97, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.97, opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-xl"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900">大模型接口设置</h2>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 leading-relaxed">
                  系统默认已接入 <strong>Agnes AI（{DEFAULT_AI_CONFIG.baseUrl}）</strong>，文本默认 <strong>{DEFAULT_AI_CONFIG.textModel}</strong>、配图默认 <strong>{DEFAULT_AI_CONFIG.imageModel}</strong>，开箱即可直接生成。如需切换自己的接口或 Key，修改后仅保存在当前浏览器本地。
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">接口协议</span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                    {(
                      [
                        { id: 'openai', label: 'Agnes / OpenAI 兼容（默认）' },
                        { id: 'gemini', label: 'Google Gemini 原生' },
                      ] as Array<{ id: ProviderProtocol; label: string }>
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          setDraftConfig((d) => ({
                            ...d,
                            protocol: p.id,
                            textModel:
                              p.id === 'gemini' && d.textModel === DEFAULT_AI_CONFIG.textModel
                                ? 'gemini-2.5-flash'
                                : p.id === 'openai' && d.textModel === 'gemini-2.5-flash'
                                ? DEFAULT_AI_CONFIG.textModel
                                : d.textModel,
                          }))
                        }
                        className={`py-1.5 px-2 text-xs font-semibold rounded-md cursor-pointer ${
                          draftConfig.protocol === p.id
                            ? 'bg-white text-blue-800 shadow-sm'
                            : 'text-slate-600'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {draftConfig.protocol === 'openai' && (
                  <div>
                    <label htmlFor="baseUrlField" className="block text-xs font-semibold text-slate-700 mb-1">
                      Base URL
                    </label>
                    <input
                      id="baseUrlField"
                      type="text"
                      value={draftConfig.baseUrl}
                      onChange={(e) => setDraftConfig((d) => ({ ...d, baseUrl: e.target.value }))}
                      placeholder={DEFAULT_AI_CONFIG.baseUrl}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="apiKeyField" className="block text-xs font-semibold text-slate-700 mb-1">
                    自定义 API Key（选填）
                  </label>
                  <input
                    id="apiKeyField"
                    type="password"
                    value={draftConfig.apiKey}
                    onChange={(e) => setDraftConfig((d) => ({ ...d, apiKey: e.target.value }))}
                    placeholder={
                      draftConfig.protocol === 'openai'
                        ? '留空即使用系统默认 Agnes AI Key'
                        : '输入 Google Gemini API Key (AIza...)'
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="textModelField" className="block text-xs font-semibold text-slate-700 mb-1">
                      文本模型（Text Model）
                    </label>
                    <input
                      id="textModelField"
                      type="text"
                      value={draftConfig.textModel}
                      onChange={(e) => setDraftConfig((d) => ({ ...d, textModel: e.target.value }))}
                      placeholder={DEFAULT_AI_CONFIG.textModel}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="imageModelField" className="block text-xs font-semibold text-slate-700 mb-1">
                      图片模型（Image Model）
                    </label>
                    <input
                      id="imageModelField"
                      type="text"
                      value={draftConfig.imageModel}
                      onChange={(e) => setDraftConfig((d) => ({ ...d, imageModel: e.target.value }))}
                      placeholder={DEFAULT_AI_CONFIG.imageModel}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={resetDefaultSettings}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  恢复默认 Agnes 配置
                </button>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={saveSettings}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                  >
                    保存设置
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* History Modal */}
      <AnimatePresence>
        {historyOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
            onClick={() => setHistoryOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.97, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.97, opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-6 max-h-[82vh] flex flex-col shadow-xl"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <FolderClock className="w-5 h-5 text-slate-700" />
                  <h2 className="text-lg font-bold text-slate-900">我的教学作品库</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="overflow-y-auto clean-scroll flex-1 space-y-2.5 pr-1">
                {history.length === 0 ? (
                  <p className="text-sm text-slate-500 py-8 text-center">
                    暂无保存的教学演示。每次生成或粘贴预览的教学页面都会自动保存在您的个人账户名下。
                  </p>
                ) : (
                  history.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">{item.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {item.grade} · {item.subject} · {formatHistoryTime(item.createdAt)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewHtml(item.html);
                            setPreviewTitle(item.title);
                            setPreviewMeta(`${item.grade}${item.subject} · 来自我的作品库`);
                            setPreviewStatus('ready');
                            setHistoryOpen(false);
                          }}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white border border-slate-300 text-slate-800 hover:border-blue-600 hover:text-blue-700 cursor-pointer"
                        >
                          打开预览
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteHistoryItem(item.id)}
                          aria-label="删除此记录"
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Change Password Modal */}
      <AnimatePresence>
        {passwordOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
            onClick={() => setPasswordOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.97, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.97, opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-xl"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900">修改登录密码</h2>
                <button
                  type="button"
                  onClick={() => setPasswordOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {initialAuthConfig.mode === 'platform' && currentUser.role !== 'admin' && (
                <div className="mb-4 p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 leading-relaxed">
                  当前为平台统一认证模式，修改密码将同步更新您在「{initialAuthConfig.platformName}」的登录密码。
                </div>
              )}

              <form onSubmit={handleChangePassword} className="space-y-3.5">
                <div>
                  <label htmlFor="oldPwdField" className="block text-xs font-semibold text-slate-700 mb-1">
                    原密码
                  </label>
                  <input
                    id="oldPwdField"
                    type="password"
                    autoComplete="current-password"
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="newPwdField" className="block text-xs font-semibold text-slate-700 mb-1">
                    新密码（至少 6 位）
                  </label>
                  <input
                    id="newPwdField"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="confirmPwdField" className="block text-xs font-semibold text-slate-700 mb-1">
                    确认新密码
                  </label>
                  <input
                    id="confirmPwdField"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                {passwordError && (
                  <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                    {passwordError}
                  </div>
                )}

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPasswordOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={passwordLoading}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50 cursor-pointer"
                  >
                    {passwordLoading ? '提交中...' : '确认修改'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Teaching System Prompt Spec Modal */}
      <AnimatePresence>
        {specOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
            onClick={() => setSpecOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.97, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.97, opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 max-h-[84vh] flex flex-col shadow-xl"
            >
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-bold text-slate-900">内置教学演示系统提示词规范</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyWithFeedback('spec', TEACHING_SYSTEM_PROMPT)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:border-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    {copiedId === 'spec' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
                    {copiedId === 'spec' ? '已复制规范' : '复制系统提示词'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpecOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-600 mb-3">
                本规范会在「一键生成」与「提示词工厂」中完整发送给大模型，确保每一页都对齐「交互实验室为核心、离线可用、教室大屏可读」的质量天花板。
              </p>
              <pre className="flex-1 overflow-y-auto clean-scroll bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed">
                {TEACHING_SYSTEM_PROMPT}
              </pre>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
