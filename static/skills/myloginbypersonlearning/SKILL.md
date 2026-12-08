---
name: myloginbypersonlearning
description: 把任意自建 Web 应用（Node/Express、Vue 等本地或 Docker 部署的项目）的登录验证改造为借用个性化学习平台（personlearning）：账号与角色由平台统一决定，本应用作为其功能模块独立运行，平台代码/数据库/部署脚本零改动。当用户要求"接入个性化学习平台的账号登录 / 用平台账号登录本项目 / 成员验证交给平台 / 把某项目改造成平台的功能模块 / 平台单点进入某应用"，或提到 personlearning、平台账号打通、第三方登录借用自研平台时使用。不适用于公网 OAuth（微信/钉钉/企业微信等第三方 SaaS 登录）。
---

# 借用个性化学习平台做登录验证（personlearning 接入改造）

## 参考实现（先看这个）

已实施并验证的完整范例：`D:\development\claude\personlearning_caozuoti`（操作题系统，教师机 7901 端口）。

- 设计与实施记录：其仓库根 `成员验证对接平台-设计文档.md`（第十四章是实施记录、独立审阅修正、部署步骤）。
- 可整段照抄的后端代码：其 `backend/platform/` 目录（client / auth / memberSync / teacherScope / adminRoutes 五个文件，TypeScript + Express + better-sqlite3）。
- 平台一侧源码（只读，用于复核接口行为）：`D:\development\claude\personlearning`。
- 平台接口文档：`D:\development\claude\personlearning_caozuoti\public\assets\file\api-member.md`。

## 核心思想（动手前先记住这五条）

1. **镜像不搬主键**：本地用户表降级为平台成员的只读镜像，新增 `platform_user_id` 等列；本地主键与全部业务外键保持不变，历史成绩/数据自然延续。
2. **会话用自己的**：签发本应用的长期 JWT（内带 `pid` = 平台用户编号），平台凭证核验一次即弃。绝不沿用平台 token——24 小时过期且无刷新接口、学生单会话会被顶掉、平台停机时全站瘫痪。
3. **两条进入路径**：主入口 = nginx 静态跳转页（与平台同源，读平台 localStorage 的凭证，放在 URL `#` 后带到本应用 `/sso`，后端调平台 `/api/auth/me` 核验，零副作用）；辅入口 = 密码代理登录（会调平台 login，学生账号会顶掉其平台会话并覆盖平台的"学生IP"，需带 `X-Client-Real-IP` 标识）。
4. **总开关可回滚**：`AUTH_MODE=platform|local`。local 时一行平台代码都不执行，改回 local 重启即回滚。
5. **平台零改动**：只用平台现成接口和用户本人的凭证，不建服务账号、不碰平台代码/数据库/镜像/部署脚本；唯一的平台侧动作是在平台入口 nginx 上加一个静态跳转页和一个 location。

## 工作流程

0. **先出方案，经用户确认后再动代码**（用户的硬性要求，含部署类改动）。
1. **核实平台事实** → 读 [references/platform-api.md](references/platform-api.md)。其中每个要依赖的接口，动手前都去 `D:\development\claude\personlearning` 的后端源码复核一遍真实的响应结构、错误码、限流与会话策略——接口文档可能过时，平台代码不会说谎。
2. **与用户确认决策点**（用下面的表，附推荐默认值），整理成设计文档。
3. **后端改造** → 读 [references/integration-pattern.md](references/integration-pattern.md)：镜像表结构、JWT 与 `pid` 校验、**跨环境 Cookie（HTTPS iframe `SameSite=None; Secure` vs 局域网 HTTP `SameSite=Lax`）**、环境变量去引号/归一化、存量账号认领、班级与多教师关系、熔断、错误映射、**ngrok 网关头与 `/health` 回退**、平台答复结构校验。
4. **前端适配**：加一个公开的 `GET /api/auth/config`（**Next.js App Router 必须 `force-dynamic` + `no-store`，且 `/login`、`/register` 由服务端 SSR 直出配置，禁止纯客户端先显示「正在加载认证配置...」**）。登录页显示认证模式徽章与「立即注册账号」（直跳 `PLATFORM_WEB_URL`），登录/SSO 成功后立即校验 `/api/auth/me` 并在 `/sso` 提供「检查第三方 Cookie」自检指南。
5. **验证** → 读 [references/pitfalls.md](references/pitfalls.md) 的"验证"一节：桩平台 + 分阶段断言 + 真实 server 端到端（含引号环境变量、HTTPS iframe Cookie 与 LAN HTTP Cookie 区分、`/health` 返回 SPA HTML 回退、`PLATFORM_SSO_ENABLED=false` 拦截）；再跑变异测试确认断言有效。
6. **部署** → 读 [references/deployment.md](references/deployment.md)。顺序严格：备份数据 → nginx 跳转页（管理员终端重载）→ 数据副本试运行容器 → 正式切换 → **先做班级对齐再通知任何师生登录** → 稳定后收紧学生密码直登。

## 需要用户确认的决策点（推荐默认值）

| 决策点 | 推荐 | 备选 |
|---|---|---|
| 单点入口怎么落地 | nginx 静态跳转页（零平台改动） | 不做单点只留密码登录；平台界面加链接（要改平台代码） |
| 平台教师角色映射 | 班主任 teacher 与学科教师 subject_teacher 都映射为本应用教师，班级范围来自平台授课关系 | 只认班主任 |
| 平台 student / parent / admin 角色 | 若目标应用有学生端，按平台角色映射 student；**若目标应用仅限教师使用（如备课/教研工具），student 亦 403 拦截**；parent / admin 一律 403 拒绝 | — |
| 超级管理员 | 保持本应用本地账号与本地登录入口 | 平台管理员映射 |
| 存量本地账号 | 首次登录自动认领（用户名+角色一致，密码方式另需旧密码通过 bcrypt 校验，单点方式另需真实姓名全等）+ 管理端"继承旧账号"合并 + 班级对齐 | 不继承，从零开始 |
| 成员写操作（注册/建号/改角色/调班/重置密码） | 平台模式下一律 403 关闭，统一到平台办理；登录页统一显示「立即注册账号」直跳 `PLATFORM_WEB_URL` | 保留部分并代理到平台 |
| 部署范围与网络入口 | 教师机 Docker 内网走 `http://adaptive-learning-backend:3000`；云端/ngrok 统一反代入口可将 `PLATFORM_BASE_URL` 与 `PLATFORM_WEB_URL` 同设为 `https://...`（无末尾斜杠，超时建议 `10000`） | 全部对接（先确认远程有没有平台） |
| 学生用密码直接登录 | `warn`（允许并提示副作用），单点入口稳定后改 `deny` | 一开始就 deny |
| 后台定时同步（服务账号） | 第一步不做，先上线观察 | 一起做（需先在平台建服务账号） |
| 班级数据 | 一并对齐平台（`platform_class_id` + 授课关系表） | 只对接登录，班级仍归本应用管 |

## 红线

- 不改平台任何代码、镜像、数据库、docker-compose、部署脚本；平台侧只允许在入口 nginx 加静态文件与 location。
- 不保存平台 token；不调用平台的管理员或服务接口；所有平台调用只带"用户本人的凭证"。
- 平台停机时：已登录用户必须不受影响（本地会话保证），新登录返回 503；不提供绕过平台的应急登录通道。
- 新建文件遵循目标仓库的换行符约定（范例仓库全部 CRLF；Windows bat 必须纯 ASCII + CRLF；PowerShell 生成的 env 文件是 `KEY=VALUE` 无引号格式）。
- `D:\nginx`、教师机 nginx 重载必须管理员终端执行（详见 deployment.md）；对用户 git 仓库只用只读方式探查，git 写操作留给用户。

## 本技能的参考文件

| 文件 | 什么时候读 |
|---|---|
| [references/platform-api.md](references/platform-api.md) | 设计前：平台已核实的接口、拓扑、会话策略与怪癖 |
| [references/integration-pattern.md](references/integration-pattern.md) | 写代码时：数据层/认证/同步/熔断/错误映射的完整做法与代码骨架 |
| [references/deployment.md](references/deployment.md) | 部署时：bat/nginx/试运行/切换顺序/回滚 |
| [references/pitfalls.md](references/pitfalls.md) | 全程：踩过的坑（含独立审阅发现的 5 处缺陷）与验证方法 |
| [assets/nginx-jump-page.html](assets/nginx-jump-page.html) | 部署单点入口时：复制后改端口与路径 |
| [assets/stub-platform-example.mjs](assets/stub-platform-example.mjs) | 写验证脚本时：桩平台的故障注入骨架 |
