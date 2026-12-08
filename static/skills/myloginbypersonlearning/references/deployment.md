# 部署：bat、nginx、切换顺序与回滚

> 范例：`D:\development\claude\personlearning_caozuoti` 的 `redeploy.bat`、`deploy\trial-7902.bat`、`deploy\nginx-bridge\caozuoti\index.html`。目标应用的目录名/端口/容器名按实际替换。

## 目录

1. Windows 脚本与 nginx 的硬性规矩
2. redeploy.bat 要改的点
3. nginx 单点入口（跳转页 + location）
4. 切换前的试运行容器
5. 切换顺序（严格按此执行）
6. 回滚与后续收紧

## 1. Windows 脚本与 nginx 的硬性规矩

- **bat 必须是 CRLF + 纯 ASCII**：LF 会破坏 `if`/`for` 块；非 ASCII 在不同代码页下会劈行。中文提示宁可写在应用里，bat 里用英文。
- `if (...) ( ... )` 块内的 `echo` 行不能含未转义的括号；块内读变量用 `!VAR!`（`setlocal EnableDelayedExpansion`）或保证变量在块外已定值，避免 `%VAR%` 在解析期展开。
- **教师机 nginx 是 1.28.0，配置 UTF-8 无 BOM + CRLF**；改动前先备份（目录惯例：`nginx.conf.bak-YYYYMMDD`）。
- **`nginx -s reload` 必须在管理员命令提示符里执行**。否则报 `OpenEvent(...) failed (5: Access is denied)`，只写进 `logs\error.log`，命令行不提示，重载悄悄失败（教师机 11 月就发生过两次）。流程：`nginx.exe -t` 通过后才 reload；`-t` 报错绝不 reload，还原备份并排查。
- 用户 git 仓库只读探查；git 写操作留给用户在 Windows 端执行。

## 2. redeploy.bat 要改的点

在原有部署脚本基础上加：

1. 配置段：`AUTH_MODE=platform`、`PLATFORM_NETWORK=mynet`、`PLATFORM_BASE_URL=http://adaptive-learning-backend:3000`、`PLATFORM_WEB_URL=http://192.168.123.3:7669`、`PLATFORM_SSO_ENABLED=true`、`ENV_FILE=<数据卷目录>\.env`。
2. 启动前检查：`docker network inspect %PLATFORM_NETWORK%` 不存在则报错退出（提示先启动平台，或改用 host.docker.internal）。
3. 首次运行生成随机 JWT 密钥到 `%ENV_FILE%`（PowerShell 一行，`RandomNumberGenerator` 48 字节 ×2，ASCII 无引号写入；docker `--env-file` 的格式是**裸 `KEY=VALUE`，不能带引号**——用户以后手工往里加配置时也要提醒这一点）。
4. `docker run` 加：`--network %PLATFORM_NETWORK%`、`--env-file "%ENV_FILE%"`、平台四个 `-e` 变量。
5. 结尾输出 Auth Mode 与平台入口地址，便于核对。

代码里密钥默认值必须视为不安全：接入时顺带把"未设置环境变量就回退到代码内默认 JWT 密钥"的问题修掉（范例仓库原先就中招），环境变量缺失时宁可启动失败。

## 3. nginx 单点入口

跳转页模板：[assets/nginx-jump-page.html](../assets/nginx-jump-page.html)（复制后改目标应用端口与 `/sso` 路径）。安装位置：教师机 `D:\nginx\html\<应用名>\index.html`；仓库里留一份同内容的源文件（范例在 `deploy\nginx-bridge\`）。

在**平台学生端**（7669）的 server 块内、`location /` 之后加（路径不含则不冲突）：

```nginx
location = /caozuoti { return 302 /caozuoti/; }
location /caozuoti/ {
    root  D:/nginx/html;
    index index.html;
    add_header Cache-Control "no-store" always;
}
```

改完依次：`diff` 与备份核对 → 检查 CRLF/UTF-8 无 BOM/花括号配平 → **管理员终端** `nginx.exe -t` → `nginx.exe -s reload`。验证：浏览器开 `http://192.168.123.3:7669/caozuoti/`，未登录平台时显示"请先登录平台"，已登录时会跳到目标应用（目标应用没部署时是 404，也算跳转页生效）。

跳转页行为：读 `localStorage.token` → 有则 `location.replace('http://<host>:<应用端口>/sso#t=' + encodeURIComponent(token))`（凭证放 `#` 后不发给服务器，目标页读后立即 `history.replaceState` 清地址栏）→ 无则显示"请先登录平台"+ 独立登录兜底链接。

## 4. 切换前的试运行容器

写一个 `deploy\trial-<端口>.bat`（范例 trial-7902.bat）：构建独立 tag 镜像 → `robocopy` 数据目录到 `data_trial` 副本（提示用户此刻别在用系统，避免 WAL 副本不一致）→ 起容器：`--network mynet`、独立端口、`-e AUTH_MODE=platform` 及平台变量、**试运行密钥写死在脚本里（视为公开值，验证完必须 `docker rm -f` 删除）**、`PLATFORM_SSO_ENABLED=false`（单点入口指向正式端口，试运行用密码登录验证）。逐项人工核对：教师登录看到名下班级/学生/题目/考试；学生登录落在正确班级；平台角色（parent/admin）被拒。

## 5. 切换顺序（严格按此执行）

1. **备份数据卷目录**（整个复制）。
2. 部署 nginx 跳转页并重载（管理员终端；`-t` 失败不 reload）。
3. 试运行容器验证（可选但强烈建议；沙盒环境跑不了 Windows 脚本，只能交给用户执行）。
4. 正式 `redeploy.bat`。首次运行生成随机密钥；**所有人需要重新登录**（旧凭证无 pid 自然失效），提前告知用户。
5. 通知师生**之前**，超管登录管理后台：①「平台对接」页"检测连接"应显示正常；②**先做班级对齐**——把原有本地班级与平台同一班级绑定。**必须在任何平台账号登录之前完成**，否则平台班级会先生成自动镜像行（`cls-plat-<id>`），对齐会被"该平台班级已对应另一个本地班级"拒绝；③「用户与角色」里对没自动认领的账号点"继承旧账号"合并历史数据。
6. 用户本人用平台账号登录确认数据都在，再通知教师和学生。学生入口：`http://192.168.123.3:7669/caozuoti/`（需先登录平台）。
7. 稳定运行一两天后收紧：`.env` 加 `PLATFORM_STUDENT_DIRECT_LOGIN=deny`（裸格式无引号），再跑一次 redeploy.bat。教师不受影响。

## 6. 回滚与后续收紧

- 回滚：`redeploy.bat` 里 `AUTH_MODE` 改回 `local` 重跑。已认领的旧账号仍用原本地密码；切换后新建的镜像账号无本地密码，登录提示"未设置本地密码"（预期）。nginx 跳转页可留着不删，无害。
- 平台侧唯一的改动（跳转页 + location）可随时用备份还原。
- 第二步（服务账号定时同步、缩短角色变化滞后）留待观察后再做；第一步不带服务账号也能完整运行。

## 7. 云端预览 / ngrok 统一反代网关部署要点

若在云端容器（如 AI Studio 预览）中对接外部学习平台，注意以下与局域网 Docker 不同的规则：

1. **网络可达性**：云端容器无法访问 `http://adaptive-learning-backend:3000` 或 `192.168.x.x`，`PLATFORM_BASE_URL` 必须填平台公网 `https://...` 地址。
2. **统一反代网关（如 nginx + ngrok）**：当 `https://xxx.ngrok-free.app` 同时作为前端入口和 `/api/*` 反代时，`PLATFORM_BASE_URL` 与 `PLATFORM_WEB_URL` **均填写同一域名**（末尾不加 `/`，不带双引号）；因走公网隧道延迟较高，`PLATFORM_TIMEOUT_MS` 建议设为 `10000`。
3. **SSO 跳转前提**：只有当该公网入口的 nginx 已部署好 `/<应用名>/` 跳转页时，才将 `PLATFORM_SSO_ENABLED` 设为 `true`；否则先设为 `false`，先用账号密码直登验证。
4. **AI Studio 等云端控制台生效确认**：修改右上角设置（⚙️）或 Secrets 中的 `AUTH_MODE=platform` 等环境变量并重启服务后，务必刷新 `/login` 观察右上角模式徽章是否从「本地独立模式」变为「平台统一认证模式」，确认环境变量真正注入成功。

