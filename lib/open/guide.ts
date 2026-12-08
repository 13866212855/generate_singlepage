export function buildOpenApiMarkdownGuide(baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return `# 课点工坊 · 开放嵌入与 API 接入指南

> 本文档面向需要调用本服务能力的第三方本地 Web 应用与 AI 智能体。
> 当前服务基址：**\`${cleanBase}\`**
> 默认零配置免登录可用（若服务端在 \`.env\` 设置了 \`OPEN_API_KEY\`，请在请求头传 \`Authorization: Bearer <KEY>\` 或在 URL 上附加 \`?token=<KEY>\`）。

---

## 一、最简接入方式（强烈推荐）：直接嵌入 \`<iframe>\`

当学生在你的应用中点击「看不懂这个知识点 / 查看互动讲解」时，无需自己写大模型调用、SSE 解析或缓存逻辑，只需在弹窗或抽屉中嵌入以下地址：

\`\`\`html
<iframe
  src="${cleanBase}/open/view?topic=sql%E6%9F%A5%E8%AF%A2&subject=%E4%BF%A1%E6%81%AF%E6%8A%80%E6%9C%AF&grade=%E9%AB%98%E4%B8%AD"
  style="width: 100%; height: 680px; border: 0; border-radius: 12px;"
  sandbox="allow-scripts"
  title="知识点互动讲解"
></iframe>
\`\`\`

### 为什么推荐直接嵌入 \`/open/view\`？
1. **首次生成自带进度动画**：首次请求约 25～60 秒，页面内置阶段进度与实时生成字符数，生成完成后**自动无缝切换为可动手互动的 HTML 教学页**。
2. **二次访问毫秒级秒开**：同一组参数会自动缓存在本地 SQLite 中（重启不丢），后续任意学生再点同一知识点直接秒开。
3. **并发请求自动合并**：多个学生同时第一次点击同一知识点，服务端仅触发一次模型生成并共享结果。
4. **零跨域、零 Cookie 依赖**：不依赖主站登录态，本地不同端口的 Web 应用均可直接嵌入。

### React / Next.js 示例片段

\`\`\`tsx
export function KnowledgeHelpModal({
  topic,
  subject = '信息技术',
  grade = '高中',
  questionContext = '',
}: {
  topic: string;
  subject?: string;
  grade?: string;
  questionContext?: string;
}) {
  const params = new URLSearchParams({ topic, subject, grade });
  if (questionContext) params.set('questionContext', questionContext);
  const src = \`${cleanBase}/open/view?\${params.toString()}\`;

  return (
    <iframe
      src={src}
      sandbox="allow-scripts"
      className="w-full h-[680px] border-0 rounded-xl bg-white"
      title={\`\${topic} - 互动讲解\`}
    />
  );
}
\`\`\`

---

## 二、进阶方式：通过 API 获取 HTML 源码

如果第三方应用需要自己控制加载动画、把 HTML 存库或自行用 \`<iframe srcdoc>\` 渲染，可调用开放接口（已开启跨端口 CORS）。

### 1. SSE 流式 / JSON 生成接口：\`POST ${cleanBase}/api/open/v1/explain\`

- **流式进度模式（推荐，\`stream: true\`，默认）**：
  - 若命中缓存，立刻推送 \`hit\` 与 \`done\` 事件（含完整 \`html\`）。
  - 若首次生成，实时推送 \`queued\` / \`progress\`（含 \`chars\`、\`stage\`、\`message\`），完成后推送 \`done\`（含 \`result.html\`）。
- **同步 JSON 模式（\`stream: false\`）**：
  - 直接返回 JSON：\`{ ok: true, cached, title, html, meta: { charCount, durationMs, model } }\`。

\`\`\`js
const res = await fetch('${cleanBase}/api/open/v1/explain', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    topic: 'sql查询',
    subject: '信息技术',
    grade: '高中',
    questionContext: '学生分不清 WHERE 和 HAVING 的过滤时机',
    preset: 'quick', // 'quick' 精炼答疑版 | 'lab' 完整实验室版（默认）
    stream: true,
  }),
});

const reader = res.body.getReader();
const decoder = new TextDecoder();
let buffer = '';

while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  buffer += decoder.decode(value, { stream: true });
  const blocks = buffer.split(/\\r?\\n\\r?\\n/);
  buffer = blocks.pop() || '';
  for (const block of blocks) {
    const line = block.split('\\n').find((l) => l.startsWith('data:'));
    if (!line) continue;
    const evt = JSON.parse(line.slice(5).trim());
    if (evt.type === 'progress') console.log(evt.message, evt.chars);
    if (evt.type === 'done') console.log('生成完成 HTML 长度:', evt.result.html.length);
  }
}
\`\`\`

### 2. 一键直出纯 HTML 接口：\`GET ${cleanBase}/api/open/v1/html\`

适合脚本或后端直接获取单文件 \`text/html\`：

\`\`\`bash
curl "${cleanBase}/api/open/v1/html?topic=sql%E6%9F%A5%E8%AF%A2&subject=%E4%BF%A1%E6%81%AF%E6%8A%80%E6%9C%AF&grade=%E9%AB%98%E4%B8%AD" -o sql-help.html
\`\`\`

### 3. 服务状态与缓存检查：\`GET ${cleanBase}/api/open/v1/health\`

返回服务状态、已缓存知识点数量及当前并发队列信息。

---

## 三、全量参数说明（\`/open/view\` 与 \`/api/open/v1/explain\` 通用）

| 参数名 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| \`topic\` | **是** | — | 知识点名称，如 \`sql查询\`、\`牛顿第一定律\`、\`二次函数图像\`（建议不超过 120 字） |
| \`subject\` | 否 | \`通用\` | 学科，如 \`信息技术\`、\`数学\`、\`物理\`、\`语文\` 等 |
| \`grade\` | 否 | \`高中\` | 学段，如 \`小学低段\`、\`小学中段\`、\`小学高段\`、\`初中\`、\`高中\`、\`中职\` |
| \`questionContext\` | 否 | 空 | 学生卡壳的具体题干或困惑点；传入后会针对性生成答疑并单独隔离缓存键 |
| \`difficultyPoints\` | 否 | 空 | 重点难点补充说明 |
| \`objectives\` | 否 | 空 | 课时目标（不传则自动提炼） |
| \`preset\` | 否 | \`lab\` | \`lab\`（完整实验室版）或 \`quick\`（快速答疑版，首次生成更快） |
| \`includeQuiz\` | 否 | \`true\` | 是否包含巩固练习 |
| \`includeStepAnimation\` | 否 | \`true\` | 是否包含分步过程演示（\`quick\` 模式下默认 \`false\`） |
| \`allowCanvas3D\` | 否 | \`true\` | 是否允许 Canvas 3D/SVG 模型（\`quick\` 模式下默认 \`false\`） |
| \`refresh\` | 否 | \`false\` | 设为 \`true\` 或 \`1\` 时绕过缓存强制重新生成并更新缓存 |
| \`toolbar\` | 否 | \`0\` | 仅 \`/open/view\` 有效；设为 \`1\` 时在顶部显示「重新生成 / 下载 HTML」工具条 |

---

## 四、给其他 AI 智能体的标准接入提示词（可直接复制）

> 当你让其他智能体开发本地 Web 应用并调用本服务时，把下面这段发给它即可：

\`\`\`text
请在当前 Web 应用中接入本地的「课点工坊」互动教学演示服务（基址：${cleanBase}）。
当学生在学习或做题遇到不懂的知识点时，打开一个模态弹窗或侧边抽屉，内部直接渲染一个 iframe，src 指向：
${cleanBase}/open/view?topic=<URL编码知识点>&subject=<学科>&grade=<学段>&questionContext=<可选错题或困惑描述>&preset=quick

注意：
1. iframe 请设置 sandbox="allow-scripts" 与充足尺寸（如 width: 100%; height: 680px; border: 0）。
2. 该地址已内置首次生成进度动画与 SQLite 本地缓存（首次几十秒，后续秒开），无需当前应用自己轮询或请求大模型。
3. 如需获取原始 HTML 字符串而非直接嵌入，可调用 POST ${cleanBase}/api/open/v1/explain（JSON 参数同上，支持 stream: true 的 SSE 进度流或 stream: false 同步返回）。
\`\`\`
`;
}
