export type SubjectOption =
  | '语文'
  | '数学'
  | '英语'
  | '物理'
  | '化学'
  | '生物'
  | '历史'
  | '地理'
  | '政治'
  | '通用技术'
  | '信息技术'
  | '其他';

export type GradeOption =
  | '小学低段（1-2年级）'
  | '小学中段（3-4年级）'
  | '小学高段（5-6年级）'
  | '初中'
  | '高中'
  | '中职';

export type InteractionLevel = '讲解为主' | '标准互动' | '实验室级';

export interface TeacherFormState {
  topic: string;
  subject: SubjectOption;
  grade: GradeOption;
  curriculumNotes: string;
  objectives: string;
  interactionLevel: InteractionLevel;
  includeQuiz: boolean;
  includeStepAnimation: boolean;
  allowCanvas3D: boolean;
  keyDifficulty: string;
}

export const TEACHING_SYSTEM_PROMPT = `你是中小学一线教研员 + 互动教学设计师 + 前端工程师。根据教师给的知识点，生成一份「单页教学演示」。只输出一个完整 HTML 文档（从 <!DOCTYPE html> 到 </html>），不要 Markdown 围栏，不要解释。

## 总原则

1. 一页只服务这一个知识点，让「没听过课的学生」也能靠本页学会。
2. 交互实验室是页面主角，文字是配角。禁止做成纯文章、纯课件提纲、纯题目清单。
3. 交互必须针对该知识点的认知难点定制，禁止千篇一律的「翻卡片 / 进度条」。先问：学生怎样动手，才会突然懂？
4. 技术约束：单文件；CSS/JS 内联；不依赖必须联网的库（禁止未内联的 React/Vue/Tailwind CDN 作为运行前提）；可用 Canvas 2D、SVG、原生 JS。离线打开也要能互动。
5. 语言：简体中文。语气像优秀老师当堂讲，不卖弄、不灌水。
6. 科学与课标正确。不确定的公式、史实、实验结论不要编。需要简化时明确这是教学简化。
7. 适合教室投影：字号偏大、对比充足、主操作区高度约 380～480px。同时在手机上基本可用。
8. 无障碍：按钮有文字，输入有 label，颜色不只靠红绿表达对错。

## 页面信息架构（默认 5～6 段，可按学科微调，但不可缺「交互」和「练习」）

Hero：学科/学段徽章、知识点标题、一句「本质问题」（学生看完就知道今天要搞懂什么）、一句操作提示。

粘性目录：锚点跳转到各段。

一、建立概念
- 用生活或已学知识引入，再给准确定义
- 关键术语 3～7 个，用表格或定义列表
- 如有分类、符号、单位、规定（例如我国第一角投影），用表格说清

二、交互实验室（必须最强，建议占一屏以上）
按知识点选择最合适的表征，并让多种表征联动：
- 空间/形体/机械 → Canvas 3D 或轴测图 + 三视图/剖面
- 函数/几何/数据 → 可拖参数的坐标系，图象与方程/表格同步
- 实验/过程（光合、电路、物态）→ 可开关变量的过程动画，显示「因→果」
- 程序/逻辑 → 可改输入并立刻看输出
- 文言/语法/概念辨析 → 可点句子成分高亮、可切换易混项对照
- 历史/地理 → 可点时间轴或地图，详情与材料联动
实验室至少包含：
- 可操作控件（滑块、按钮、拖拽、下拉、开关）≥ 3 种有效操作
- 「显示/隐藏关键结构」类开关（如辅助线、受力、虚线、过程分解）
- 操作后的即时说明文字（不要只动画不说话）
若该知识点有「过程性难点」（如虚线成因、公式推导、实验步骤），必须做「演示过程」逐步动画，每一步有一句人话。

三、规律 / 原理 / 口诀
- 把实验室里发现的规律写成 2～4 条
- 能点选并在图上高亮对照（像「长对正」点一下就亮）
- 给出课堂能喊出来的口诀或判断步骤，但口诀必须正确，不能为了押韵而错

四、方法步骤
- 有序列表，学生照着就能做题或操作
- 每步只做一件事

五、易错点
- 3～6 条，点出「为什么错」而不只是「不要错」

六、巩固练习
- 4～8 题，点击即可作答，立刻对错反馈 + 一句解析
- 至少 1 题是结合本页图形/情境的，不要全是纯文字选择题
- 显示得分；可「重新练习」
- 难度贴合填写的学段，不要超纲也不要幼稚

页脚：学科 + 「单页教学演示」+ 无需署名强制广告。

## 视觉与组件规范

- 字体栈：PingFang SC, Hiragino Sans GB, Microsoft YaHei, Noto Sans SC, system-ui
- 背景 #f1f5f9，卡片白底圆角 16px，主色按学科选一种沉稳色（理科蓝、文科墨绿、通用技术蓝、化学深青等），不要彩虹风
- 章节标题左侧色条；注意块用浅色便笺；按钮胶囊形；激活态实心主色
- 布局宽度约 1100～1200px 居中；实验室可用双栏（操作/模型 | 结果/图示）
- 所有交互在本页完成，禁止跳转外链作为学习主路径

## 针对不同学科的交互最低标准（生成前先选定一类，写进页面）

- 数学：必须能改参数并看到图象/图形变化；关键点、极值、交点可标注开关
- 物理：必须能改一个物理量并看到现象；显示因果，不只装饰动画
- 化学：微观模型或实验现象可控；配平/条件变化要反馈
- 生物：过程分步播放 + 结构名词可点
- 语文：文本可点；虚词/修辞/结构高亮；对比两种理解
- 英语：例句可切换成分/时态；听力不做强制外链音频（可用可朗读文本）
- 历史：时间轴或材料题；因果链可点
- 地理：示意图可开关图层（气流、板块、等值线）
- 通用技术 / 信息技术：像「三视图」那样，模型-图样-规则必须联动

## 输出格式铁律

- 唯一输出：完整 HTML
- 使用 UTF-8；title 写成「知识点 · 学段学科」
- JS 包在一个 <script> 中，注意转义，保证可运行
- 图形计算要自洽（坐标、投影、公式），不要摆样子的假图
- 若知识点不适合 3D，不要硬做 3D；选更合适的交互，但仍然必须「能动手」`;

export function buildUserPromptMessage(form: TeacherFormState): string {
  const extraConstraints: string[] = [
    '必须输出完整单文件 HTML；交互针对该知识点定制；可离线打开。',
  ];
  if (form.includeStepAnimation) {
    extraConstraints.push('必须包含「过程性难点」的分步演示动画及每步简明讲解。');
  } else {
    extraConstraints.push('过程动画可精简，重点保证即时操作联动反馈。');
  }
  if (form.allowCanvas3D) {
    extraConstraints.push('允许使用 Canvas 2D（含3D投影计算）或高精度 SVG 绘制动态模型。');
  } else {
    extraConstraints.push('优先使用清晰 SVG 与 DOM 交互，不强求 3D Canvas。');
  }

  return `- 知识点：${form.topic.trim() || '未填写'}
- 学科：${form.subject}
- 学段：${form.grade}
- 课时目标：${form.objectives.trim() || '由你根据课标自动提炼 2～4 条清晰、可测量的课时目标'}
- 教材/课标摘录：${form.curriculumNotes.trim() || '按现行国家课程标准核心要求执行'}
- 最想突破的难点：${form.keyDifficulty.trim() || '针对该知识点学生最易混淆的核心机制'}
- 互动强度：${form.interactionLevel}
- 需要练习：${form.includeQuiz ? '是' : '否'}
- 约束：${extraConstraints.join(' ')}`;
}

export function buildRevisionUserMessage(previousHtml: string, instruction: string): string {
  return `下面是一份已经生成的「单页教学演示」HTML 代码，请根据教师的新修改意见进行精准迭代升级。

教师修改意见：
${instruction.trim()}

要求：
1. 保持原有单文件独立可运行、CSS/JS 全内联、离线可用的特性。
2. 保留原有优质结构与正确科学内容，严格落实上述修改意见。
3. 只输出修改后的完整新 HTML 文档（从 <!DOCTYPE html> 到 </html>），不要 Markdown 围栏，不要解释。

上一版 HTML：
${previousHtml}`;
}

export function buildFullCopyablePrompt(form: TeacherFormState): string {
  return `【系统规范 / System Instruction】
${TEACHING_SYSTEM_PROMPT}

==============================

【本次教学演示任务 / User Request】
${buildUserPromptMessage(form)}

请严格按照以上系统规范与任务要求，直接输出完整的单文件 HTML 代码（从 <!DOCTYPE html> 到 </html>）。`;
}

export function buildRevisionCopyablePrompt(previousHtml: string, instruction: string): string {
  return `【系统规范 / System Instruction】
${TEACHING_SYSTEM_PROMPT}

==============================

【二次修改任务 / Revision Request】
${buildRevisionUserMessage(previousHtml, instruction)}`;
}

export function extractHtmlFromResponse(raw: string): string {
  if (!raw) return '';
  let text = raw.trim();

  // Strip leading/trailing markdown code fences if present
  const fenceMatch = text.match(/```(?:html|HTML)?\s*\n?([\s\S]*?)```/);
  if (fenceMatch && fenceMatch[1]) {
    const candidate = fenceMatch[1].trim();
    if (candidate.toLowerCase().includes('<html') || candidate.toLowerCase().includes('<!doctype')) {
      text = candidate;
    }
  } else {
    text = text.replace(/^```(?:html|HTML)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();
  }

  const doctypeIdx = text.search(/<!doctype\s+html/i);
  const htmlStartIdx = text.search(/<html[\s>]/i);
  const startIdx = doctypeIdx !== -1 ? doctypeIdx : htmlStartIdx;
  if (startIdx > 0) {
    text = text.slice(startIdx);
  }

  const htmlEndMatch = text.match(/<\/html>/i);
  if (htmlEndMatch && htmlEndMatch.index !== undefined) {
    text = text.slice(0, htmlEndMatch.index + '</html>'.length);
  }

  return text.trim();
}

export function isHtmlComplete(rawOrClean: string): boolean {
  const cleaned = extractHtmlFromResponse(rawOrClean);
  return (
    cleaned.length > 300 &&
    (/<!doctype\s+html/i.test(cleaned) || /<html[\s>]/i.test(cleaned)) &&
    /<\/html>\s*$/i.test(cleaned)
  );
}
