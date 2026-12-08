# 坑与验证方法

> 前五条来自对已验证实现（caozuoti 接入）的独立审阅，属实现缺陷而非设计问题——**做新接入时逐条对照，别再犯**。

## 已踩过的坑

### 1. 熔断被畸形输入误触发（高危）

任何人对公开的 `/sso` 发 3 个格式非法的"平台凭证"（含中文/换行/超长），`fetch` 在发出请求前就抛 `TypeError`，若把这类异常计入熔断，30 秒内全站无法登录，且每 30 秒一个请求就能维持。修复：**凭证先做 `/^[\x21-\x7e]{1,4096}$/` 格式校验**（不过直接 401，不进熔断），`/sso` 挂与登录相同的限流器。

### 2. 被替换的班主任永久保留访问权（高危）

新班主任接任时若把旧班主任的关系改标为 `legacy`，而归属判定又认 `classes.teacher_id`，被替换者会一直看到班级和学生（凭证 7 天有效，且重新登录也清不掉）。正确做法见 integration-pattern.md 第 8 节：平台关系原样保留、新班主任登录时删同班他人 homeroom 行、两种平台关系一起清理、被移出者若是归属教师则撤销归属。**验证场景**：教师 A 登录→平台上换成教师 B→B 登录→A 的旧凭证必须看不到班级。

### 3. 第二阶段平台错误变成 500

密码在平台校验通过后，"取学生档案/班级信息"这些后续调用失败时，若没纳入统一的错误映射，用户看到 500"登录失败"。所有平台调用（包括登录成功后的资料补齐）都要走同一张错误映射表。

### 4. 平台答复结构异常时的连锁反应

平台新建的班落在班级表缓存有效期内 → 学生被写成"未分班"；班级表接口挂了 → 缓存不回退则登录整个失败；答复是 200 但非 JSON / 缺字段 → 被当成"空数据"，**最坏会清空学科教师的全部授课关系**。修复三板斧：未命中强制刷新、失败回退旧值、结构校验不过按 502 拒绝（绝不覆盖本地）。

### 5. 合并旧账号漏项

迁移外键清单要含**教师自建知识点的 owner_id** 这类容易漏的表；**禁用状态要带到保留下来的旧账号行**（否则被禁用的账号借合并恢复访问）。迁移前把目标库所有含用户外键的表 grep 一遍（owner_id / teacher_id / user_id / student_id / admin_id / sender_id / adjusted_by），逐表列出再写事务。

### 6. nginx 重载静默失败

非管理员终端 `nginx -s reload` 报 `OpenEvent(...) failed (5: Access is denied)`，只写进 `logs\error.log`，命令行毫无提示，新旧配置不一致排查半天。部署文档里必须写明"管理员终端执行"；核对方法：看 `logs/error.log` 有无新的 Access denied，或浏览器行为是否符合预期。

### 7. 班级对齐的时序

任何平台账号登录都会给平台班级生成自动镜像行（`cls-plat-<id>`）；之后再想把这个平台班级对齐到原有本地班级会被唯一性拒绝。**切换顺序里"先对齐再通知师生"是硬约束**，不是建议。

### 8. 单点自动认领的抢注风险（设计层面，接入时必须向用户说明）

平台姓名可自填，单点认领条件"用户名+角色+真实姓名全等"中姓名不算强证明：若旧账号主人尚未在平台注册，他人可在平台抢注同名同姓名账号并通过单点继承其历史数据（前提是平台当时开放注册且对方知道用户名与姓名）。当前按设计保留；收紧方案：仅对"无业务数据"的旧账号自动认领，或提供开关关闭单点认领改走管理端合并。**每次接入都把这个风险和选项摆给用户**。

### 9. Windows 环境的零碎坑

- docker `--env-file` 是裸 `KEY=VALUE`，带引号的值会把引号算进密钥。
- bat 一律纯 ASCII + CRLF；`if (...)` 块内 echo 行避免括号；`%VAR%` 在块内是解析期展开。
- 仓库若约定 CRLF，用 Write 工具新建的文件是 LF，写完统一转 CRLF 再交付。
- 生成的 env/密钥文件不入库；bat 里写死的试运行密钥视为公开值，验证完删除容器。

### 10. Next.js 构建期静态固化 `AUTH_MODE` 与登录页卡死「正在加载认证配置...」

Next.js App Router 下，`GET /api/auth/config` 和 `GET /api/health` 若不显式声明 `export const dynamic = 'force-dynamic';` 和 `Cache-Control: no-store`，`next build` 会把构建期默认 `AUTH_MODE=local` 静态缓存进构建产物，运行时改环境变量也不生效。另外，如果 `/login`、`/register` 做成纯客户端组件并在 `useEffect` 拉完 `/api/auth/config` 才渲染表单，一旦遇到容器刚改完配置重启或脚本缓存错位，页面会一直卡在「正在加载认证配置...」。修复：路由加 `force-dynamic` + `no-store`，`/login` 与 `/register` 改为动态 Server Component 服务端直出 `initialConfig`。

### 11. 跨站 `iframe` 拒收 Cookie 与局域网 HTTP 误开 `Secure`

在 AI Studio 等 HTTPS 嵌入 `iframe` 预览场景下，若会话 Cookie 只写 `SameSite=Lax`（或未加 `Secure`），浏览器会直接静默丢弃 Cookie——接口返回 200 但跳回首页马上又被踢回 `/login`。反过来，若根据 `APP_URL=https://...` 一刀切开启 `Secure`，局域网 `http://192.168.x.x:7906` 访问时浏览器也会拒收 `Secure` Cookie。修复：优先按请求头（`COOKIE_SECURE` / `x-forwarded-proto` 首段 / `origin` / `referer`）区分 HTTPS 与明文 HTTP，且前端登录与 `/sso` 成功后立即调一次 `/api/auth/me` 自检 Cookie 写入状态，并在 `/sso` 提供「检查第三方 Cookie」自检与操作指南。

### 12. ngrok / 统一反代网关导致 `/health` 返回 HTML 与隧道超时

当平台通过 ngrok（如 `https://xxx.ngrok-free.app`）或 nginx 统一反代前端 + `/api/*` 时：
- ngrok 免费隧道对未带特定请求头的调用可能返回拦截警告 HTML 页，因此服务端所有平台 `fetch()` 必须附带 `'ngrok-skip-browser-warning': 'true'`。
- 统一反代通常只将 `/api/*` 转发给后端，`/health` 会落回前端 SPA 的 `index.html`（200 `text/html`），导致 `platformHealthCheck()` 误判平台不可用。修复：`/health` 返回非 JSON（`BAD_RESPONSE`）或 404 时自动回退探测 `/api/auth/public/classes`。
- 走公网隧道延迟显著高于内网，建议 `PLATFORM_TIMEOUT_MS` 设为 `10000`（而非 `6000`）。

### 13. 环境变量带引号、`PLATFORM_SSO_ENABLED=false` 未拦截、以及 `local` 模式静默迷惑用户

云端 Secrets 弹窗或手工编辑常误加引号（如 `"platform"`）、前后空格或网址末尾 `/`，必须用 `cleanEnvValue()` 清洗并统一小写枚举；`PLATFORM_SSO_ENABLED=false` 时后端 `/api/auth/sso` 必须同步拒绝（403 `SSO_DISABLED`），不能只靠前端隐藏按钮；同时在登录页右上角明示当前模式徽章，并在 `local` 模式 401 报错中提醒「当前处于本地独立模式，不会请求外部平台」，避免排查时误以为密码错误。

### 14. 教师无班级或返回 `null` 导致登录 502

平台接口在教师尚未分配班级时可能返回 `{ classInfo: null }`、`{ classes: null }` 或 `NO_CLASS` / `CLASS_NOT_FOUND`。`platformGetTeacherClassInfo` 与 `platformGetSubjectTeacherInfo` 均须兼容返回 `[]`，不能按结构异常抛出 502。

## 验证方法（接入代码必须过这一关）

沙盒里没有 Windows 命令行 / PowerShell / nginx / 真实平台，bat 与 nginx 只能逐行推敲，**代码行为靠桩平台验证**。范例达到了：直连断言 175 条（5 阶段）+ 真实 server 端到端 55 条 + 变异测试。

1. **桩平台**：Node http 起一个假平台（端口如 7999），固定一组用户/班级（覆盖 student、无班学生、班主任、学科教师、parent、admin、待认领旧号场景），实现 login/me/profile/class-info/subject-teacher/public-classes/password/health。骨架见 [assets/stub-platform-example.mjs](../assets/stub-platform-example.mjs)。必须支持故障注入：按路径返回 HTML 502、返回 200 非 JSON（html200）、挂起不响应（hang）、覆盖指定接口的响应体（测结构校验）、签发任意用户的有效/过期 token。
2. **直连断言**（绕过前端，直接起 Express 应用）：分阶段跑同一脚本，各自全新/复用数据目录——
   - P：平台模式全新库（种子被跳过、公开配置、注册关闭、两种登录、角色拒绝、认领、初始密码提醒、跨角色越权）；
   - D：同一目录改 `deny` 策略（调平台前拦截已知学生、首次仍走平台、教师不受影响、上阶段数据还在）；
   - L：local 模式全新库（回归：演示数据、注册、本地登录一切如旧）；
   - M：先 local 初始化再切 platform（存量数据保留、演示账号不重复）；
   - R：每处修复的回归（熔断误触、教师权限残留、错误映射、缓存三态、结构校验、合并、限流、**带引号环境变量解析、`PLATFORM_SSO_ENABLED=false` 返回 403、`/health` 返回 SPA HTML 回退、`ngrok-skip-browser-warning` 请求头、HTTPS `iframe` Cookie `SameSite=None; Secure` vs 局域网 HTTP `SameSite=Lax`**）。
3. **端到端**：用生产构建 + 真实服务（或 `next start`）起完整服务，断言 `/login` 与 `/register` SSR 直出（不含加载中占位）、`/api/auth/config` 动态随环境变量切换且带 `no-store`、前端页面模式徽章文案、公开配置 JSON、跨角色 403、平台挂起→超时 503、宕机→熔断打开→已登录用户不受影响→恢复后熔断关闭、管理端接口。
4. **变异测试**：把关键修复临时改回错误写法（沙盒副本！），对应断言必须变红，否则断言是"怎么跑都过"的假覆盖；改完从真实仓库重新同步副本。
5. 静态关：`tsc --noEmit`、eslint、`next build`（或目标栈的构建）全绿；换行符清点（每个改过的文件 CRLF 数 == 总行数）；确认沙盒里自建的测试脚本没有残留进真实仓库；确认 `.git` 里没有 index.lock（沙盒/子代理跑过 git 会留下）。
6. **没验证过的要明说**：与真实平台的联调、bat/nginx 的实跑，属于教师机上的用户操作；交付说明里列出"已在沙盒验证"与"需在教师机确认"两份清单。
