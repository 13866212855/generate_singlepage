# 个性化学习平台（personlearning）已核实事实

> 状态标注：以下均为 2026-11-27 对照平台源码逐条核实过的事实。**每次接入新应用前仍要复核**：平台的代码会演进，这里只记录核实方法与当时的结论。复核入口：`D:\development\claude\personlearning`（平台源码）与 `D:\development\claude\personlearning_caozuoti\public\assets\file\api-member.md`（接口文档，可能滞后于代码）。

## 目录

1. 部署拓扑与网络
2. 认证与成员接口（含真实响应结构）
3. 会话与安全策略
4. 前端登录态存储
5. 角色体系
6. 平台侧已知问题（只告知，不改动）
7. 复核清单

## 1. 部署拓扑与网络

| 项 | 值 |
|---|---|
| 后端容器 | `adaptive-learning-backend`，容器内 3000 端口，宿主机发布 7667 |
| Docker 网络 | `mynet`（平台各容器共用；目标应用容器加入该网络后可直接用容器名访问） |
| 学生端入口 | Windows nginx `http://192.168.123.3:7669`（`D:\nginx\conf\nginx.conf` 的 7669 server 块，proxy 到 127.0.0.1:17669），nginx 版本 1.28.0 |
| 管理端入口 | 7670 端口 |
| 目标应用访问后端的两种方式 | ①加入 `mynet` 后用 `http://adaptive-learning-backend:3000`（推荐）；②不经内网用 `http://host.docker.internal:7667` |

平台入口 7669 的 server 块里，后端会读取 `X-Client-Real-IP` 请求头记录"学生IP"（因为容器内 nginx 写的 X-Real-IP 是 Docker 网关地址）。目标应用代理学生的密码登录时，应带一个固定标识（范例用 `caozuoti-direct-login`）避免把网关 IP 写进平台。

## 2. 认证与成员接口

所有响应都是 JSON。错误结构统一为 `{ "error": { "code": "...", "message": "...", ... } }`。

| 接口 | 方法与凭证 | 成功响应 | 要点 |
|---|---|---|---|
| 登录 | `POST /api/auth/login`，body `{username, password}`，无凭证 | `{ token, user: { id:number, username, name, role, class_id:number\|null, grade:'high', grade_level, current_subject_id } }` | 平台后端**没有登录限流**（前端有限流）；错误码 `MISSING_FIELDS`、`INVALID_CREDENTIALS`（带 `hasSecurityQuestions` 标志提示密保找回）；登录结果可能带 `nameConflict`（班级同名账号冲突标记） |
| 核验凭证 | `GET /api/auth/me`，Bearer token | `{ user: { id, username, name, role } }` | 单点入口的核心调用；401 错误码 `TOKEN_EXPIRED` / `INVALID_TOKEN` |
| 学生档案 | `GET /api/student/profile`，学生本人凭证 | `{ user: { ..., gradeLevel, class_id, className? } }` | 无班级时 `class_id` 为 null |
| 班主任带班 | `GET /api/parent/teacher/class-info`，班主任凭证 | `{ classInfo: { id, className, grade, gradeLevel }, subjects, teacherCurrentSubjectId }` | 无班级报 `NO_CLASS`(400) / `CLASS_NOT_FOUND`(404)；subject_teacher 角色调用时返回其第一个班 |
| 学科教师授课班级 | `GET /api/parent/subject-teacher/info`，学科教师凭证 | `{ subjectInfo: { id, name }, classes: [{ id, className, grade, gradeLevel }] }` | 一次拿全部授课班级 |
| 公开班级表 | `GET /api/auth/public/classes`，无凭证 | `{ classes: [{ id, class_name, grade, grade_level }] }` | 可做进程内缓存（范例缓存 10 分钟 + 未命中强制刷新 + 失败回退旧值） |
| 修改密码 | `PUT /api/auth/profile/password`，本人凭证，body `{oldPassword, newPassword}` | `{ message }` | 错误码 `MISSING_FIELDS`、`WEAK_PASSWORD`（<6 位）、`INVALID_PASSWORD`（原密码错） |
| 健康检查 | `GET /health`，无凭证 | `{ status:'ok', timestamp, service }` | JSON 响应，可做熔断探测（管理端检测连接时要绕过熔断） |

角色申请审核中的账号登录报 `APPLICATION_PENDING` / `APPLICATION_REJECTED`；平台过载时可能有 429。

## 3. 会话与安全策略

- **学生单会话**：学生在别处再登录会使旧 token 失效（`/api/auth/me` 返回 401 `SESSION_REPLACED`，提示"您的账号已在其他电脑上登录"）。所以目标应用代理学生密码登录会顶掉该生在平台网页端的登录——这是 warn/deny 策略的由来。
- **教师 token 多端并存**，无单会话限制。
- token 有效期约 24 小时，**没有刷新接口**——这是"会话必须用自己的"的根本原因。
- 平台后端对登录**无限流**；目标应用必须自带限流（含 `/sso`）。
- 用户**姓名可以自行修改**（`userController` 的 updateBasicInfo），因此"真实姓名相同"不能作为强身份证明——单点自动认领存在被抢注的理论风险，接入时要把这一点明确告知用户（见 pitfalls.md 第 8 条）。

## 4. 前端登录态存储

- 学生端（student-app，Vue）：`localStorage.token`（纯 token 字符串）+ `localStorage.user`（JSON 字符串）。
- 管理端（admin-app）：同样用 `token` 键。
- 单点跳转页就是读同源（192.168.123.3:7669）下的 `localStorage.token`。**平台路由里没有 `/caozuoti` 之类的路径**，在入口 nginx 上加静态路径不会冲突；平台自己的 redeploy.bat 只检查配置里的转发语句，不会覆盖手工加的 location。
- 跳转页有两条前提：学生必须用 `192.168.123.3:7669` 这个地址访问平台（换域名/localhost 就读不到登录态）；依赖平台把凭证存在名为 `token` 的键里。两条都要在 UI 上给出降级提示。

## 5. 角色体系

| 平台角色 | 含义 | 目标应用处理 |
|---|---|---|
| `student` | 学生 | 映射为本应用学生 |
| `teacher` | 班主任（平台上一个班一名） | 映射为本应用教师；带班来自 class-info |
| `subject_teacher` | 学科教师（可带多班） | 同样映射为教师；带班来自 subject-teacher/info |
| `parent` | 家长 | 403 拒绝 |
| `admin` | 平台管理员 | 403 拒绝（目标应用的超管保持本地账号） |

## 6. 平台侧已知问题（只告知用户，不改动）

- 平台 `server.js` 首次启动且无管理员时，会创建用户名 `admin`、常见默认口令的管理员账号——生产上若没改过，服务账号绝不能用它。
- 平台仓库的 `docker-compose.yml` 与 `backend/.env.remote` 含明文数据库密码/密钥。
- 平台用户 ID 是 MySQL 自增整数；被删用户的 ID 是否会被复用未确认——若复用，目标应用的镜像行会让新账号继承旧数据。接入时作为残余风险告知。

## 7. 复核清单（每次接入前过一遍）

1. `POST /api/auth/login` 的响应结构（尤其 user 字段名与角色取值）。
2. `/api/auth/me` 对失效凭证的错误码与 HTTP 状态。
3. 学生/班主任/学科教师三个"本人资料"接口的路径与响应结构。
4. 公开班级表的路径与字段名（`class_name`/`grade_level`，与登录响应里的命名不同）。
5. 学生单会话策略是否仍然成立（决定 warn/deny 的必要性）。
6. 前端 localStorage 键名（决定跳转页能不能读到凭证）。
7. `mynet` 网络名与后端容器名（决定 PLATFORM_BASE_URL）。
8. 平台入口 nginx 的 server 块与端口号（决定跳转页放哪）。
