# 集成模式：后端与前端怎么改

> 代码骨架均摘自已验证的实现（`D:\development\claude\personlearning_caozuoti\backend\platform\`，TypeScript + Express + better-sqlite3）。其他技术栈按同样的语义翻译。

## 目录

1. 环境变量与配置
2. 数据层：镜像表与班级关系
3. 会话：自己的 JWT + pid 校验
4. 认证路由（登录 / 单点 / 配置 / 改密）
5. 平台客户端（超时、熔断、结构校验）
6. 错误映射表
7. 成员同步与存量账号认领
8. 班级与多教师关系（最易出错的部分）
9. 教师数据范围（归属口径）
10. 前端模式适配

## 1. 环境变量与配置

```ts
export type AuthMode = 'local' | 'platform';
function cleanEnvValue(raw?: string): string {
  let s = (raw || '').trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  return s;
}
const authMode = cleanEnvValue(process.env.AUTH_MODE).toLowerCase() === 'platform' ? 'platform' : 'local';
// PLATFORM_BASE_URL    平台后端地址（去末尾 /）；容器内网 http://adaptive-learning-backend:3000；公网/ngrok 统一反代可填 https://xxx.ngrok-free.app
// PLATFORM_WEB_URL     平台前端地址（去末尾 /）；内网 http://192.168.123.3:7669；公网/ngrok 填 https://xxx.ngrok-free.app
// PLATFORM_SSO_ENABLED 跳转页部署好后设 true，否则设 false；后端 /api/auth/sso 必须同步校验此开关
// PLATFORM_STUDENT_DIRECT_LOGIN  warn/deny/allow（对纯教师端应用仍按角色拦截学生）
// PLATFORM_TIMEOUT_MS  单次平台调用超时，内网默认 6000，ngrok/公网隧道建议 10000
```

所有平台相关代码集中在一个目录（如 `lib/platform/` 或 `backend/platform/`），受 `authMode` 一个开关控制：local 时一行都不执行。注意：
- 对所有环境变量统一做 `cleanEnvValue()`（去空白、去误填的单双引号、枚举转小写、URL 去末尾 `/`），避免云端平台 Secrets 弹窗或 `.env` 复制带引号导致配置失效。
- 生产环境若 `JWT_SECRET` 缺失或不足 16 位，登录/注册接口必须捕获并直接返回可读的 JSON `500 CONFIG_ERROR`，不能返回未捕获 HTML 500。

## 2. 数据层：镜像表与班级关系

用户表**只加列、不改主键**，用 `hasColumn` 守卫做非破坏式 ALTER：

```
users 新增列：
  platform_user_id  INTEGER     -- 平台用户编号
  platform_username TEXT         -- 平台用户名（可能与本地不同：本地同名时加 #id 后缀）
  platform_role     TEXT         -- 平台原始角色（teacher / subject_teacher / student）
  platform_status   TEXT         -- ok / deleted
  platform_synced_at TEXT
  platform_class_id INTEGER      -- 学生在平台的班级编号

部分唯一索引（关键：不约束旧账号的 NULL）：
  CREATE UNIQUE INDEX idx_users_platform_user_id ON users(platform_user_id) WHERE platform_user_id IS NOT NULL;

classes 新增列：platform_class_id INTEGER, platform_synced_at TEXT

新表 class_teachers（一个班多名教师）：
  CREATE TABLE class_teachers (class_id TEXT NOT NULL, teacher_id TEXT NOT NULL,
    relation TEXT NOT NULL,   -- homeroom(班主任) / subject(学科教师) / legacy(平台对接前的本地归属)
    PRIMARY KEY (class_id, teacher_id));
```

平台模式下的启动行为差异：跳过演示账号/演示班级/示例考试的种子；跳过"把无 `teacher_id` 学生统一挂到默认班"的兜底（平台模式下无班级是合法状态）；默认注册目标返回空（注册已关闭）。

平台账号的镜像行**不存密码**：`password_hash` 写随机值，因此切回 local 后这些账号无法登录（提示未设置本地密码），这是预期的安全行为。

## 3. 会话：自己的 JWT + pid 校验

签发：`signPortalToken({ sub: 本地id, username, role, pid: 平台用户编号 })`，有效期沿用本应用原有策略（范例 7 天）。中间件在平台模式下加两道检查：

```
row.platform_status === 'deleted'            → 401 账号已在平台注销
!row.platform_user_id || decoded.pid !== row.platform_user_id
                                             → 401 登录已失效，请重新登录
```

第二道检查让切换模式前签发的旧凭证自然失效，也保证镜像行换绑后旧凭证作废。

**跨环境 Session Cookie 策略（关键：兼容云端 iframe 与局域网 HTTP）**：
- 云端嵌入 `iframe`（HTTPS 跨站预览，如 AI Studio）必须下发 `sameSite: 'none', secure: true`，否则浏览器拒收 Cookie，出现「登录接口返回 200 但跳回首页又被踢回 `/login`」。
- 局域网 HTTP（如 `http://192.168.123.3:7906`）**绝不能**设 `secure: true`，否则非 HTTPS 浏览器同样拒收 Cookie；应下发 `sameSite: 'lax', secure: false`。
- `isHttpsRequest(req)` 判定顺序：`COOKIE_SECURE` 显式环境变量（`'true'` / `'false'`）→ `x-forwarded-proto` 首段 === `'https'` → `x-forwarded-ssl === 'on'` → `origin`/`referer` 以 `https://` 开头 → `req.nextUrl.protocol === 'https:'`；仅当 `origin`/`referer` 不是明确 `http://` 且 `host` 非回环地址时，才回退参考 `APP_URL.startsWith('https://')`。

## 4. 认证路由

| 路由 | 平台模式行为 |
|---|---|
| `POST /api/auth/login` | 代理到平台 login；`deny` 策略时**先查本地已绑定的学生账号直接 403**（不调平台、不顶掉会话），调完平台后再按平台角色兜底拦截一次 |
| `POST /api/auth/sso` | 挂与登录相同的限流器；**必须同时校验 `authMode === 'platform' && isSsoEnabled()`**（否则 403 `SSO_DISABLED`）；先校验凭证格式再转发 |
| `GET /api/auth/config` | 公开，返回模式配置（Next.js App Router 必须声明 `export const dynamic = 'force-dynamic'` + `Cache-Control: no-store`，防止构建期静态缓存成 `local`） |
| `GET /api/health` | 同上，若返回 `authMode` 也必须声明 `force-dynamic` + `no-store` |
| `POST /api/auth/change-password` | 用原密码先向平台换一个凭证，再调平台改密接口；成功后清本地"首次登录改密"标记。**必须 async** |
| `POST /api/auth/register` | 403 账号由平台统一管理 |
| `PUT /api/auth/profile`（改名） | 403 姓名由平台统一维护 |

单点入口（/sso）的流程：读 body 里的平台 token → 调 `/api/auth/me` 核验（401 →"平台登录已过期，请回到平台重新登录"）→ 用本人凭证补齐角色资料（学生 profile / 班主任 class-info / 学科教师 subject-teacher/info，`NO_CLASS`/`CLASS_NOT_FOUND` 或 `classInfo: null`/`classes: null` 不算错误，按无班级 `[]` 处理）→ 同步镜像 → 签发自己的 token。

## 5. 平台客户端（超时、熔断、结构校验）

照抄范例 `backend/platform/client.ts`。语义要点：

1. 每个请求带 `AbortController` 超时（默认 6s）。
2. **凭证先做格式校验再发请求**：`/^[\x21-\x7e]{1,4096}$/` 不通过直接 401，且**不计入熔断**——否则任何人对公开接口发 3 个含中文/换行的"凭证"就能让熔断打开 30 秒，全站无法登录（独立审阅发现的真实缺陷）。
3. 熔断：连续 3 次网络级失败（超时/连接失败）→ 30 秒内快速失败 503；管理端的"检测连接"带 `ignoreBreaker`。
4. 平台成功状态但响应不是 JSON → 502 `BAD_RESPONSE`（平台的接口全是 JSON；拿到 HTML 说明打到了别的东西上）。
5. **公网隧道与统一反代兼容**：所有平台 `fetch()` 请求头默认附带 `'ngrok-skip-browser-warning': 'true'`，防止 ngrok 免费隧道返回警告 HTML 页；同时在 `platformHealthCheck()` 中，若 `/health` 返回 `BAD_RESPONSE`（常见于 nginx 统一入口只转发 `/api/*` 到后端、`/health` 落回前端 SPA HTML）或 `404`，自动回退探测 `/api/auth/public/classes`。
6. **平台答复必须做结构校验**（`expectShape`：应有字段是对象；列表 `Array.isArray`），缺字段按 502 处理——绝不能把残缺答复当成"空数据"去覆盖本地（最坏会清空教师的全部授课关系）。注意：班主任接口返回 `classInfo: null` 或学科教师返回 `classes: null` / `NO_CLASS` 时应视为合法的无班级状态 `[]`。
7. 公开班级表缓存：TTL 内直接用；**未命中强制刷新一次**（平台新建的班落在缓存期内）；刷新失败回退旧值（查不到班名不应让已通过平台验证的登录整个失败）；结构不对拒绝写入缓存。
8. 只封装这些调用（全部用用户本人凭证）：login（带 `X-Client-Real-IP` 标识）、me、student/profile、parent/teacher/class-info、parent/subject-teacher/info、auth/public/classes、profile/password、health。

## 6. 错误映射表

平台层错误统一转成 `PlatformError(status, code, message)`，再映射为面向用户的 `AuthError`：

| 来源 | 映射 |
|---|---|
| 网络不通/超时/熔断打开（status 0） | 503 成员验证服务暂时不可用 |
| 平台返回非预期结构 | 502 |
| `MISSING_FIELDS` | 400 请输入用户名和密码 |
| `INVALID_CREDENTIALS` | 401 账号或密码错误（`hasSecurityQuestions` 时附密保找回提示）；**文案不要回显用户名** |
| `APPLICATION_PENDING` / `APPLICATION_REJECTED` | 403 对应提示 |
| `WEAK_PASSWORD` / `INVALID_PASSWORD` | 400 新密码过短 / 原密码不正确 |
| 平台 429 | 429 登录过于频繁 |
| 其他平台错误 | 502 成员验证失败 |

**第二阶段调用也要走这个映射**：密码已通过后，取学生档案/班级信息的调用若失败，必须同样映射（502/503），不能漏成 500（独立审阅发现的缺陷之一）。

## 7. 成员同步与存量账号认领

`syncPlatformMember(member, { password? })` 的语义（照抄范例 memberSync.ts）：

1. 按 `platform_user_id` 找镜像行；找到则更新。
2. 没找到时**尝试认领旧本地账号**：`platform_user_id IS NULL AND username = ? AND role = ?` 的候选中——密码方式要求本次输入的密码通过该行 bcrypt 哈希校验；单点方式要求真实姓名完全相同。三个条件（用户名、角色、密码/姓名）缺一不可，防止抢注与同名误认领。
3. 认领 = 把绑定五列写到旧行上，历史数据零搬迁。认领失败则新建镜像行 `stu-plat-<id>` / `tch-plat-<id>`（本地同名时用户名加 `#平台id` 后缀），随机密码哈希。
4. 教师更新姓名、授课关系；学生更新年级/班级/归属教师（班级用镜像 id，无班级写"未分班"）。
5. `must_change_password`：密码方式且密码为平台默认值 111111 时置 1，否则沿用旧行值。
6. 禁用账号仍返回 403（本应用的禁用优先于平台）。

管理端工具（挂在 `/api/admin/platform/*`，仅平台模式可用，管理员本地凭证）：

- `GET /status`：模式、地址、熔断/最近连通、绑定与未绑定账号数、已对齐/未对齐班级数。
- `POST /check`：健康检查（绕过熔断），返回耗时。
- `GET /align-candidates` / `POST /align-class`：本地班级 ↔ 平台班级对齐（班名归一化后给默认建议；平台不可达时允许只按编号对齐）。
- `POST /merge`：把"未绑定旧账号"并入"已绑定平台账号"——**事务内**迁移全部业务表的外键（submissions / exam_submissions / notifications / exams / questions / **knowledge_points.owner_id** / classes / class_teachers / drafts(UPDATE OR IGNORE + 清残留) / ai_generation_logs / generation_jobs / admin_logs / users.teacher_id）、迁移禁用状态、清唯一约束后回绑、删除镜像行、写管理日志。

## 8. 班级与多教师关系（最易出错的部分，独立审阅在此发现最重的缺陷）

规则（范例 memberSync.ts 的 `syncTeacherRelations` / `setClassPrimaryTeacher`）：

- 班级镜像 id 用 `cls-plat-<平台班级id>`；班名展示时补年级前缀。
- 教师登录时写入/更新自己的关系行；**班主任额外成为 `classes.teacher_id`（归属教师）**；学科教师只在该班无归属教师时才补位成为归属教师。
- **归属教师被替换时：只把"本地旧归属"（无平台关系或已是 legacy）降级为 legacy；来自平台的关系（homeroom/subject）原样保留**——把平台关系改标 legacy 会让被替换的教师永久保留访问权。
- 新班主任登录时，**删除该班其他人的 homeroom 关系行**（平台上一个班只有一名班主任；被替换者可能很久不登录，不能等他自己登录才清理）。
- 清理过期关系时**两种平台关系一起查**（教师在平台上换过角色后旧角色关系也要清）；无论哪种身份被移出，若他是该班归属教师，都要清空 `classes.teacher_id` 与班内学生的 `users.teacher_id`。

归属判定统一走 `class_teachers` + `classes.teacher_id` 双口径（见第 9 节），教师被平台移出后，旧凭证立即看不到该班。

## 9. 教师数据范围（归属口径）

```sql
-- 教师可见的班级（两个占位符，绑定教师 id 两次）
(teacher_id = ? OR id IN (SELECT class_id FROM class_teachers WHERE teacher_id = ?))
-- 教师可见的学生
(teacher_id = ? OR class_id IN (SELECT class_id FROM class_teachers WHERE teacher_id = ?))
```

抽出统一函数 `ownsClass / ownsStudent / ownsAllStudents / ownsAssignments / getTeacherClassIds`，替换所有原 `teacher_id = ?` 的判断，**包括考试指派目标**（范例原本漏了这处校验，顺手补上）。local 模式下这些条件退化为原语义（class_teachers 为空）。

## 10. 前端模式适配

公开 `GET /api/auth/config`（Next.js App Router 必须 `export const dynamic = 'force-dynamic'` + `Cache-Control: no-store`；前端拉取带 `{ cache: 'no-store' }`，失败不缓存）：

```json
{ "mode": "platform|local", "platformName": "个性化学习平台",
  "platformWebUrl": "...", "platformWebUrlConfigured": true, "platformRegisterUrl": "...",
  "ssoEnabled": true, "ssoEntryUrl": ".../<app>/",
  "studentDirectLogin": "warn", "registrationEnabled": false, "memberManagement": false,
  "platformIsPrivateAddress": false }
```

- **SSR 直出配置（重要）**：在 Next.js App Router 中，`/login` 与 `/register` 页面必须做成 `force-dynamic` 的 Server Component，直接把 `getPublicAuthConfig()` 传给客户端表单组件作为 `initialConfig`。切忌做成纯客户端加载后再渲染表单（服务重启或脚本慢时页面会永远卡在「正在加载认证配置...」）。
- 登录页：右上角醒目展示模式徽章（`平台统一认证模式` vs `本地独立模式`）；若浏览器为公网域名而 `platformIsPrivateAddress=true` 显示告警横幅；`ssoEnabled` 时显示「从平台进入」主按钮 + 分隔线 + 密码表单；`local` 模式下 401 报错附带提示「当前处于本地独立模式，不会请求外部平台，请确认 `AUTH_MODE=platform`」。
- 注册入口与注册页：当处于 `platform` 模式或已配置 `PLATFORM_WEB_URL` 时，登录页底部链接统一为「立即注册账号」并直接在新标签页跳转到 `PLATFORM_WEB_URL`（而不是本项目内部注册），`/register` 也改为平台引导页。
- **登录 / SSO 后置 Cookie 自检**：`/login` 与 `/sso` 收到 200 后，立即请求一次 `GET /api/auth/me`（`cache: 'no-store'`）确认 Cookie 已实际写入；若失败则提示浏览器可能拦截了第三方 Cookie，并在 `/sso` 错误页提供「检查第三方 Cookie」诊断面板（检测 `navigator.cookieEnabled`、是否处于 `iframe`、试探 Cookie 写入，并给出「新标签页打开登录」及 Chrome/Edge/Safari 放行步骤）。
- 学生页头：若含学生端，平台模式加"返回平台"链接；无班级学生横幅改为"请老师在平台把你加入班级"。
- 教师/管理端：`memberManagement=false` 时隐藏所有成员写操作（新建班级/编辑班级/添加学生/CSV 导入/重置密码/创建教师/改角色/调班/设默认归属），原横幅位置换成平台提示；管理端加「平台对接」页签（状态卡 + 检测连接 + 班级对齐表 + "继承旧账号"合并入口）。配置加载完成前按"由平台管理"处理，避免控件闪现。
- 改密处加一句提示：平台模式下改密会同步修改平台密码。
