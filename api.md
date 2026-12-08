# 课点工坊 · 第三方本地应用接入说明（Open Embed & API）

> 本项目内置免登录开放嵌入页与 API：第三方本地 Web 应用只需知道本项目的访问地址（如 `http://localhost:3000`），传入知识点等必要参数，即可直接展示或获取单文件互动教学 HTML 页面。
>
> - **交互式调试与文档页**：访问 `<服务地址>/open/docs`（支持在线测试嵌入、实时查看生成效果、一键复制给智能体的接入提示词）
> - **在线动态 Markdown 指南**：`GET <服务地址>/api/open/v1/guide`（自动带入当前实例地址，可直接喂给其他 AI 智能体读取）

---

## 一、最简接入方式（强烈推荐）：直接嵌入 `<iframe>`

适合学生在个性化学习平台或智能体生成的本地 Web 应用中点击「我不懂 / 查看互动讲解」时直接弹出：

```html
<iframe
  src="http://localhost:3000/open/view?topic=sql%E6%9F%A5%E8%AF%A2&subject=%E4%BF%A1%E6%81%AF%E6%8A%80%E6%9C%AF&grade=%E9%AB%98%E4%B8%AD"
  style="width: 100%; height: 680px; border: 0; border-radius: 12px;"
  sandbox="allow-scripts"
  title="知识点互动讲解"
></iframe>
```

**运行机制与体验保障**：
1. **首次生成不干等**：首次请求未命中缓存时，`/open/view` 会先展示友好的进度界面（实时显示阶段、已生成字符数），生成完成后自动无缝切换为完整互动 HTML 页。
2. **二次访问秒开**：生成成功的页面自动存入本项目 SQLite 缓存（重启不丢失），后续同一参数请求在毫秒内直接渲染。
3. **并发请求合并**：多名学生同时首次点击同一知识点时，服务端只向大模型发起 1 次请求并共享输出流。
4. **无需额外 `.env` 配置**：本地默认零配置直接可用；若未来需限制调用方，只需在服务端 `.env` 中增加 `OPEN_API_KEY`（调用时在 header 传 `Authorization: Bearer <KEY>` 或 URL 传 `?token=<KEY>`）。

---

## 二、进阶 API 方式（获取 HTML 字符串或 SSE 进度）

若第三方应用需要自己控制弹窗 Loading UI 或将 HTML 存入自身系统，可调用：

### 1. SSE 流式 / 同步 JSON 生成：`POST /api/open/v1/explain`

请求体（JSON）：

```json
{
  "topic": "sql查询",
  "subject": "信息技术",
  "grade": "高中",
  "questionContext": "学生分不清 WHERE 和 HAVING 的过滤时机",
  "preset": "quick",
  "stream": true
}
```

- `stream: true`（默认）：返回 `text/event-stream`：
  - 命中缓存：立即返回 `hit` 与 `done`（含 `result.html`）
  - 首次生成：持续推送 `queued` / `progress`（`stage`, `chars`, `message`），完成后推送 `done`（含 `result.html`）
- `stream: false`：同步阻塞等待生成完成并返回 `{ ok: true, cached, title, html, meta }`
- `format: "html"`：直接返回纯 `text/html; charset=utf-8`

### 2. 直接获取纯 HTML：`GET /api/open/v1/html`

```bash
curl "http://localhost:3000/api/open/v1/html?topic=sql%E6%9F%A5%E8%AF%A2&subject=%E4%BF%A1%E6%81%AF%E6%8A%80%E6%9C%AF&grade=%E9%AB%98%E4%B8%AD" -o sql.html
```

### 3. 健康与缓存状态：`GET /api/open/v1/health`

返回 `{ status: "ok", authRequired, cacheCount, totalCacheHits, activeJobs, queuedWaiters, maxConcurrent }`。

---

## 三、通用参数列表

| 参数 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `topic` | **是** | — | 知识点名称（最长 120 字），如 `sql查询`、`牛顿第一定律` |
| `subject` | 否 | `通用` | 学科名称，如 `信息技术`、`数学`、`物理`、`语文` 等 |
| `grade` | 否 | `高中` | 学段：`小学低段` / `小学中段` / `小学高段` / `初中` / `高中` / `中职` |
| `questionContext` | 否 | 空 | 学生错题上下文或具体困惑点（会参与生成针对性答疑，并单独区分缓存键） |
| `difficultyPoints` | 否 | 空 | 重点难点补充说明 |
| `objectives` | 否 | 空 | 课时目标 |
| `preset` | 否 | `lab` | `lab`（完整实验室版）或 `quick`（精炼答疑版，首次生成更快） |
| `includeQuiz` | 否 | `true` | 是否生成即时巩固练习 |
| `includeStepAnimation` | 否 | `true` | 是否生成分步动画（`quick` 下默认 `false`） |
| `allowCanvas3D` | 否 | `true` | 是否允许 3D/Canvas（`quick` 下默认 `false`） |
| `refresh` | 否 | `false` | 设为 `true` / `1` 时强制绕过缓存重新生成 |
| `toolbar` | 否 | `0` | 仅 `/open/view` 有效；设为 `1` 时顶部显示重新生成与下载按钮 |
