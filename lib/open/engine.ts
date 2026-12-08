import crypto from 'node:crypto';
import {
  TEACHING_SYSTEM_PROMPT,
  buildUserPromptMessage,
  extractHtmlFromResponse,
  isHtmlComplete,
  type GradeOption,
  type SubjectOption,
  type TeacherFormState,
} from '@/lib/system-prompt';
import { getCachedOpenDemo, saveCachedOpenDemo } from './cache';

export type OpenPresetMode = 'lab' | 'quick';

export interface OpenExplainInput {
  topic?: unknown;
  subject?: unknown;
  grade?: unknown;
  questionContext?: unknown;
  difficultyPoints?: unknown;
  objectives?: unknown;
  preset?: unknown;
  includeQuiz?: unknown;
  includeStepAnimation?: unknown;
  allowCanvas3D?: unknown;
  refresh?: unknown;
}

export interface NormalizedOpenRequest {
  topic: string;
  subject: SubjectOption;
  subjectLabel: string;
  grade: GradeOption;
  questionContext: string;
  difficultyPoints: string;
  objectives: string;
  preset: OpenPresetMode;
  includeQuiz: boolean;
  includeStepAnimation: boolean;
  allowCanvas3D: boolean;
  refresh: boolean;
  cacheKey: string;
}

export interface OpenExplainResult {
  cached: boolean;
  cacheKey: string;
  topic: string;
  subject: string;
  grade: string;
  preset: OpenPresetMode;
  title: string;
  html: string;
  charCount: number;
  durationMs: number;
  model: string;
  wasTruncated: boolean;
}

export type OpenJobEvent =
  | { type: 'hit'; title: string; html: string; charCount: number; cacheKey: string }
  | { type: 'queued'; position: number; message: string }
  | {
      type: 'progress';
      stage: 'connecting' | 'thinking' | 'generating' | 'continuing';
      chars: number;
      round: number;
      message: string;
    }
  | { type: 'done'; result: OpenExplainResult }
  | { type: 'error'; error: string; status: number };

interface InFlightJob {
  cacheKey: string;
  startedAt: number;
  lastEvent: OpenJobEvent;
  listeners: Set<(evt: OpenJobEvent) => void>;
  promise: Promise<OpenExplainResult>;
}

interface QueueState {
  active: number;
  waiters: Array<() => void>;
}

declare global {
  var __kdOpenInFlightJobs: Map<string, InFlightJob> | undefined;
  var __kdOpenQueueState: QueueState | undefined;
}

const SUBJECT_OPTIONS: SubjectOption[] = [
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

const SUBJECT_ALIASES: Array<[RegExp, SubjectOption]> = [
  [/^(语文|chinese|古诗|文言)/i, '语文'],
  [/^(数学|math|高数|代数|几何)/i, '数学'],
  [/^(英语|english)/i, '英语'],
  [/^(物理|physics)/i, '物理'],
  [/^(化学|chemistry)/i, '化学'],
  [/^(生物|biology)/i, '生物'],
  [/^(历史|history)/i, '历史'],
  [/^(地理|geography)/i, '地理'],
  [/^(政治|思政|道法|道德与法治)/i, '政治'],
  [/^(通用技术|技术与设计)/i, '通用技术'],
  [/^(信息技术|计算机|编程|python|sql|数据库|算法|cs)/i, '信息技术'],
];

const GRADE_ALIASES: Array<[RegExp, GradeOption]> = [
  [/^(小学低|1-2|一年级|二年级)/i, '小学低段（1-2年级）'],
  [/^(小学中|3-4|三年级|四年级)/i, '小学中段（3-4年级）'],
  [/^(小学高|5-6|五年级|六年级|小学)/i, '小学高段（5-6年级）'],
  [/^(初中|初一|初二|初三|七年级|八年级|九年级|middle)/i, '初中'],
  [/^(中职|职高|技校|中专)/i, '中职'],
  [/^(高中|高一|高二|高三|high)/i, '高中'],
];

function cleanBoundedString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function parseBool(val: unknown, fallback: boolean): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (lower === 'true' || lower === '1' || lower === 'yes') return true;
    if (lower === 'false' || lower === '0' || lower === 'no') return false;
  }
  return fallback;
}

function resolveSubject(raw: string): { option: SubjectOption; label: string } {
  if (!raw) return { option: '其他', label: '通用' };
  const exact = SUBJECT_OPTIONS.find((s) => s === raw);
  if (exact) return { option: exact, label: exact };
  for (const [pattern, mapped] of SUBJECT_ALIASES) {
    if (pattern.test(raw)) {
      return { option: mapped, label: raw };
    }
  }
  return { option: '其他', label: raw };
}

function resolveGrade(raw: string): GradeOption {
  if (!raw) return '高中';
  const exact: GradeOption[] = [
    '小学低段（1-2年级）',
    '小学中段（3-4年级）',
    '小学高段（5-6年级）',
    '初中',
    '高中',
    '中职',
  ];
  const found = exact.find((g) => g === raw);
  if (found) return found;
  for (const [pattern, mapped] of GRADE_ALIASES) {
    if (pattern.test(raw)) return mapped;
  }
  return '高中';
}

function normalizeCacheText(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function normalizeOpenRequest(input: OpenExplainInput): NormalizedOpenRequest {
  const topic = cleanBoundedString(input.topic, 120);
  if (!topic) {
    throw new OpenRequestError('请传入知识点名称 topic（例如 topic=sql查询）。', 400);
  }

  const rawSubject = cleanBoundedString(input.subject, 40);
  const { option: subject, label: subjectLabel } = resolveSubject(rawSubject);
  const grade = resolveGrade(cleanBoundedString(input.grade, 40));
  const questionContext = cleanBoundedString(input.questionContext, 1200);
  const difficultyPoints = cleanBoundedString(input.difficultyPoints, 600);
  const objectives = cleanBoundedString(input.objectives, 600);

  const rawPreset = cleanBoundedString(input.preset, 20).toLowerCase();
  const preset: OpenPresetMode = rawPreset === 'quick' ? 'quick' : 'lab';

  const includeQuiz = parseBool(input.includeQuiz, true);
  const includeStepAnimation = parseBool(input.includeStepAnimation, preset !== 'quick');
  const allowCanvas3D = parseBool(input.allowCanvas3D, preset !== 'quick');
  const refresh = parseBool(input.refresh, false);

  const keyPayload = {
    v: 1,
    topic: normalizeCacheText(topic),
    subject: subjectLabel === '通用' ? '通用' : normalizeCacheText(subjectLabel),
    grade,
    questionContext: normalizeCacheText(questionContext),
    difficultyPoints: normalizeCacheText(difficultyPoints),
    objectives: normalizeCacheText(objectives),
    preset,
    includeQuiz,
    includeStepAnimation,
    allowCanvas3D,
  };

  const cacheKey = crypto.createHash('sha256').update(JSON.stringify(keyPayload)).digest('hex');

  return {
    topic,
    subject,
    subjectLabel,
    grade,
    questionContext,
    difficultyPoints,
    objectives,
    preset,
    includeQuiz,
    includeStepAnimation,
    allowCanvas3D,
    refresh,
    cacheKey,
  };
}

export class OpenRequestError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'OpenRequestError';
    this.status = status;
  }
}

export function extractHtmlTitle(html: string, fallbackTopic: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (match && match[1]) {
    const clean = match[1].replace(/\s+/g, ' ').trim();
    if (clean) return clean.slice(0, 120);
  }
  return fallbackTopic;
}

function getInFlightMap(): Map<string, InFlightJob> {
  if (!globalThis.__kdOpenInFlightJobs) {
    globalThis.__kdOpenInFlightJobs = new Map();
  }
  return globalThis.__kdOpenInFlightJobs;
}

function getQueueState(): QueueState {
  if (!globalThis.__kdOpenQueueState) {
    globalThis.__kdOpenQueueState = { active: 0, waiters: [] };
  }
  return globalThis.__kdOpenQueueState;
}

function getMaxConcurrent(): number {
  const n = Number(process.env.OPEN_API_MAX_CONCURRENT || 3);
  return Number.isFinite(n) && n >= 1 ? Math.min(10, Math.floor(n)) : 3;
}

async function acquireConcurrencySlot(onQueued: (position: number) => void): Promise<() => void> {
  const state = getQueueState();
  const limit = getMaxConcurrent();
  if (state.active < limit) {
    state.active += 1;
    return () => {
      state.active = Math.max(0, state.active - 1);
      const next = state.waiters.shift();
      if (next) next();
    };
  }

  return new Promise<() => void>((resolve) => {
    const pos = state.waiters.length + 1;
    onQueued(pos);
    state.waiters.push(() => {
      state.active += 1;
      resolve(() => {
        state.active = Math.max(0, state.active - 1);
        const next = state.waiters.shift();
        if (next) next();
      });
    });
  });
}

function drainSseBuffer(buffer: string): {
  events: Array<{ done?: boolean; data?: Record<string, unknown> }>;
  rest: string;
} {
  const events: Array<{ done?: boolean; data?: Record<string, unknown> }> = [];
  let cursor = 0;

  while (cursor < buffer.length) {
    const dataIdx = buffer.indexOf('data:', cursor);
    if (dataIdx === -1) return { events, rest: '' };

    let pos = dataIdx + 5;
    while (pos < buffer.length && (buffer[pos] === ' ' || buffer[pos] === '\t')) {
      pos++;
    }
    if (pos >= buffer.length) return { events, rest: buffer.slice(dataIdx) };
    if (buffer.startsWith('[DONE]', pos)) {
      events.push({ done: true });
      cursor = pos + 6;
      continue;
    }
    if (buffer[pos] !== '{') {
      const nl = buffer.indexOf('\n', pos);
      if (nl === -1) return { events, rest: buffer.slice(dataIdx) };
      cursor = nl + 1;
      continue;
    }

    let depth = 0;
    let inString = false;
    let escaped = false;
    let endIdx = -1;
    for (let i = pos; i < buffer.length; i++) {
      const ch = buffer[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
      } else {
        if (ch === '"') inString = true;
        else if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) {
            endIdx = i + 1;
            break;
          }
        }
      }
    }

    if (endIdx === -1) return { events, rest: buffer.slice(dataIdx) };

    const jsonStr = buffer.slice(pos, endIdx);
    try {
      events.push({ data: JSON.parse(jsonStr) as Record<string, unknown> });
    } catch {
      // Ignore malformed chunk
    }
    cursor = endIdx;
  }

  return { events, rest: '' };
}

function translateUpstreamError(status: number, rawMessage: string): string {
  const msg = (rawMessage || '').toLowerCase();
  if (status === 401 || status === 403 || msg.includes('invalid_api_key') || msg.includes('incorrect api key')) {
    return '服务端模型 API Key 无效或权限不足（401/403），请检查服务端 AGNES_API_KEY 配置。';
  }
  if (status === 429 || msg.includes('rate_limit') || msg.includes('quota')) {
    return '上游模型请求过于频繁或额度不足（429），请稍后重试。';
  }
  if (msg.includes('content_filter') || msg.includes('safety')) {
    return '当前知识点表述触发安全审核，请微调参数后重试。';
  }
  return rawMessage || `上游模型服务异常（HTTP ${status}）`;
}

function buildOpenUserPrompt(req: NormalizedOpenRequest): string {
  const difficultyParts: string[] = [];
  if (req.difficultyPoints) {
    difficultyParts.push(req.difficultyPoints);
  }
  if (req.questionContext) {
    difficultyParts.push(`学生在学习/做题中遇到的具体卡壳场景或错题上下文：${req.questionContext}（请针对该困惑点在交互实验室和易错剖析中重点讲解）`);
  }
  if (req.preset === 'quick') {
    difficultyParts.push('本次作为学生即时答疑帮助页使用：保持结构清晰、重点突出、交互精准且代码精炼，避免冗长铺垫。');
  }

  const formState: TeacherFormState = {
    topic: req.topic,
    subject: req.subject,
    grade: req.grade,
    curriculumNotes: req.subjectLabel && req.subjectLabel !== req.subject ? `具体学科方向：${req.subjectLabel}` : '',
    objectives: req.objectives,
    interactionLevel: req.preset === 'quick' ? '标准互动' : '实验室级',
    includeQuiz: req.includeQuiz,
    includeStepAnimation: req.includeStepAnimation,
    allowCanvas3D: req.allowCanvas3D,
    keyDifficulty: difficultyParts.join('；'),
  };

  return buildUserPromptMessage(formState);
}

async function callUpstreamModelTurn(
  baseUrl: string,
  apiKey: string,
  model: string,
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  onReasoning: () => void,
  onContent: (delta: string) => void
): Promise<{ text: string; finishReason: string }> {
  const upstreamRes = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: 32768,
      temperature: 0.55,
      stream: true,
    }),
  });

  if (!upstreamRes.ok) {
    const rawBody = await upstreamRes.text();
    let rawErr = rawBody;
    try {
      const parsed = JSON.parse(rawBody);
      rawErr = parsed?.error?.message || parsed?.message || rawBody;
    } catch {
      // Non-JSON upstream error
    }
    throw new OpenRequestError(translateUpstreamError(upstreamRes.status, rawErr), upstreamRes.status >= 400 && upstreamRes.status < 600 ? upstreamRes.status : 502);
  }

  if (!upstreamRes.body) {
    throw new OpenRequestError('上游模型未返回流式响应体。', 502);
  }

  const reader = upstreamRes.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let turnText = '';
  let finishReason = '';

  const handleEvents = (events: Array<{ done?: boolean; data?: Record<string, unknown> }>) => {
    for (const evt of events) {
      if (evt.done || !evt.data) continue;
      if (evt.data.error && typeof evt.data.error === 'object') {
        const errObj = evt.data.error as { code?: number; message?: string };
        throw new OpenRequestError(
          translateUpstreamError(errObj.code || 502, errObj.message || ''),
          errObj.code && errObj.code >= 400 ? errObj.code : 502
        );
      }
      const choices = evt.data.choices as
        | Array<{ delta?: { content?: string; reasoning_content?: string }; finish_reason?: string | null }>
        | undefined;
      const choice = choices?.[0];
      if (!choice) continue;
      if (choice.finish_reason) finishReason = choice.finish_reason;
      if (typeof choice.delta?.reasoning_content === 'string' && choice.delta.reasoning_content.length > 0) {
        onReasoning();
      }
      if (typeof choice.delta?.content === 'string' && choice.delta.content.length > 0) {
        turnText += choice.delta.content;
        onContent(choice.delta.content);
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const { events, rest } = drainSseBuffer(buffer);
    buffer = rest;
    handleEvents(events);
  }
  if (buffer.trim()) {
    const { events } = drainSseBuffer(buffer);
    handleEvents(events);
  }

  return { text: turnText, finishReason };
}

async function runGenerationPipeline(
  req: NormalizedOpenRequest,
  emit: (evt: OpenJobEvent) => void
): Promise<OpenExplainResult> {
  const startedAt = Date.now();
  const baseUrl = (process.env.AGNES_API_BASE_URL || 'https://apihub.agnes-ai.com/v1').trim().replace(/\/+$/, '');
  const apiKey = process.env.AGNES_API_KEY?.trim() || '';
  const model = process.env.AGNES_TEXT_MODEL?.trim() || 'agnes-2.5-flash';

  if (!apiKey) {
    throw new OpenRequestError('服务端尚未配置 AGNES_API_KEY，无法执行生成。', 503);
  }

  const release = await acquireConcurrencySlot((position) => {
    emit({
      type: 'queued',
      position,
      message: `当前有其他知识点正在生成，已为您排队（前方 ${position} 个任务）...`,
    });
  });

  try {
    const userPrompt = buildOpenUserPrompt(req);
    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      { role: 'system', content: TEACHING_SYSTEM_PROMPT },
      { role: 'user', content: userPrompt },
    ];

    let fullRaw = '';
    let continuationCount = 0;
    let lastFinishReason = '';
    let lastProgressPush = 0;
    const MAX_CONTINUATIONS = 2;

    emit({
      type: 'progress',
      stage: 'connecting',
      chars: 0,
      round: 0,
      message: `正在为「${req.topic}」连接教学演示引擎...`,
    });

    while (continuationCount <= MAX_CONTINUATIONS) {
      const round = continuationCount;
      let reasoningSegments = 0;

      if (round > 0) {
        emit({
          type: 'progress',
          stage: 'continuing',
          chars: fullRaw.length,
          round,
          message: `检测到页面较长，正在自动补全第 ${round} 段...`,
        });
      }

      const { text: turnText, finishReason } = await callUpstreamModelTurn(
        baseUrl,
        apiKey,
        model,
        messages,
        () => {
          reasoningSegments += 1;
          const now = Date.now();
          if (fullRaw.length === 0 && now - lastProgressPush > 450) {
            lastProgressPush = now;
            emit({
              type: 'progress',
              stage: 'thinking',
              chars: 0,
              round,
              message: `正在构思「${req.topic}」概念拆解与互动实验（第 ${reasoningSegments} 步）...`,
            });
          }
        },
        (delta) => {
          fullRaw += delta;
          const now = Date.now();
          if (now - lastProgressPush > 320) {
            lastProgressPush = now;
            emit({
              type: 'progress',
              stage: round > 0 ? 'continuing' : 'generating',
              chars: fullRaw.length,
              round,
              message:
                round > 0
                  ? `正在补全页面交互代码（已生成 ${fullRaw.length.toLocaleString()} 字符）...`
                  : `正在编写单页互动讲解与实验（已生成 ${fullRaw.length.toLocaleString()} 字符）...`,
            });
          }
        }
      );

      lastFinishReason = finishReason;

      if (isHtmlComplete(fullRaw)) {
        break;
      }

      const needsContinue =
        finishReason === 'length' ||
        finishReason === 'MAX_TOKENS' ||
        !extractHtmlFromResponse(fullRaw).toLowerCase().includes('</html>');

      if (!needsContinue || !turnText.trim() || continuationCount >= MAX_CONTINUATIONS) {
        break;
      }

      continuationCount += 1;
      messages.push({ role: 'assistant', content: turnText });
      messages.push({
        role: 'user',
        content:
          '输出在闭合前中断了。请从断点继续，只输出剩余 HTML 代码，不要重复前面已经输出过的标签，不要 Markdown 代码围栏，直到完整输出 </html> 结束。',
      });
    }

    const cleanedHtml = extractHtmlFromResponse(fullRaw);
    const complete = isHtmlComplete(cleanedHtml);

    if (!cleanedHtml || cleanedHtml.length < 300 || (!/<html[\s>]/i.test(cleanedHtml) && !/<!doctype\s+html/i.test(cleanedHtml))) {
      throw new OpenRequestError('模型未返回有效的完整 HTML 页面，请重试。', 502);
    }

    const title = extractHtmlTitle(cleanedHtml, req.topic);
    saveCachedOpenDemo({
      cacheKey: req.cacheKey,
      topic: req.topic,
      subject: req.subjectLabel,
      grade: req.grade,
      preset: req.preset,
      title,
      html: cleanedHtml,
      model,
    });

    const result: OpenExplainResult = {
      cached: false,
      cacheKey: req.cacheKey,
      topic: req.topic,
      subject: req.subjectLabel,
      grade: req.grade,
      preset: req.preset,
      title,
      html: cleanedHtml,
      charCount: cleanedHtml.length,
      durationMs: Date.now() - startedAt,
      model,
      wasTruncated: !complete && (lastFinishReason === 'length' || lastFinishReason === 'MAX_TOKENS'),
    };

    emit({ type: 'done', result });
    return result;
  } finally {
    release();
  }
}

export function getImmediateCacheHit(req: NormalizedOpenRequest): OpenExplainResult | null {
  if (req.refresh) return null;
  const cached = getCachedOpenDemo(req.cacheKey);
  if (!cached) return null;
  return {
    cached: true,
    cacheKey: cached.cacheKey,
    topic: cached.topic,
    subject: cached.subject,
    grade: cached.grade,
    preset: cached.preset === 'quick' ? 'quick' : 'lab',
    title: cached.title,
    html: cached.html,
    charCount: cached.charCount,
    durationMs: 0,
    model: cached.model,
    wasTruncated: false,
  };
}

export function startOrJoinOpenGeneration(
  req: NormalizedOpenRequest,
  onEvent?: (evt: OpenJobEvent) => void
): { promise: Promise<OpenExplainResult>; unsubscribe: () => void } {
  const hit = getImmediateCacheHit(req);
  if (hit) {
    if (onEvent) {
      onEvent({
        type: 'hit',
        title: hit.title,
        html: hit.html,
        charCount: hit.charCount,
        cacheKey: hit.cacheKey,
      });
      onEvent({ type: 'done', result: hit });
    }
    return {
      promise: Promise.resolve(hit),
      unsubscribe: () => {},
    };
  }

  const jobs = getInFlightMap();
  let job = !req.refresh ? jobs.get(req.cacheKey) : undefined;

  if (!job) {
    const listeners = new Set<(evt: OpenJobEvent) => void>();
    const initialEvent: OpenJobEvent = {
      type: 'progress',
      stage: 'connecting',
      chars: 0,
      round: 0,
      message: `已收到「${req.topic}」请求，准备启动生成引擎...`,
    };

    const jobRef: InFlightJob = {
      cacheKey: req.cacheKey,
      startedAt: Date.now(),
      lastEvent: initialEvent,
      listeners,
      promise: Promise.resolve({} as OpenExplainResult),
    };

    const emit = (evt: OpenJobEvent) => {
      jobRef.lastEvent = evt;
      for (const listener of listeners) {
        try {
          listener(evt);
        } catch {
          // Ignore broken subscriber
        }
      }
    };

    jobRef.promise = runGenerationPipeline(req, emit)
      .catch((err) => {
        const status = err instanceof OpenRequestError ? err.status : 500;
        const message = err instanceof Error ? err.message : '生成失败，请稍后重试';
        emit({ type: 'error', error: message, status });
        throw err;
      })
      .finally(() => {
        const current = jobs.get(req.cacheKey);
        if (current === jobRef) {
          jobs.delete(req.cacheKey);
        }
      });

    jobs.set(req.cacheKey, jobRef);
    job = jobRef;
  }

  if (onEvent) {
    job.listeners.add(onEvent);
    // Replay current stage immediately so new subscribers don't wait silently
    onEvent(job.lastEvent);
  }

  const currentJob = job;
  return {
    promise: currentJob.promise,
    unsubscribe: () => {
      if (onEvent) {
        currentJob.listeners.delete(onEvent);
      }
    },
  };
}

export function getOpenEngineStatus(): { activeJobs: number; queuedWaiters: number; maxConcurrent: number } {
  const jobs = getInFlightMap();
  const q = getQueueState();
  return {
    activeJobs: jobs.size,
    queuedWaiters: q.waiters.length,
    maxConcurrent: getMaxConcurrent(),
  };
}
