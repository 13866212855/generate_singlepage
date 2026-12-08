# 课点工坊 · 知识点单页教学演示生成器

一个面向中小学、中职与高中教师的 AI 单页互动教学演示生成器。输入知识点后，可一键调用大模型生成离线可传播的 HTML 微型互动实验室，支持文本增量修改、教学配图生成与离线嵌入导出，并内置教师成员管理与「个性化学习平台」双模式认证对接。

## 功能特性

- **知识点单页生成**：填写学段、学科、知识点与教学要求，调用文本大模型流式生成完整单页互动 HTML。
- **增量修改**：对已生成的页面用自然语言追加修改指令，模型按上下文增量升级，不重头生成。
- **教学配图**：调用图片大模型生成教学示意图，自动智能优化（最长边不超过 1200px、转 WebP 高质量压缩），可一键内联嵌入 HTML，离线双击打开依然可见。
- **离线导出**：生成的单页 HTML 自包含样式与脚本，可直接保存、传播、投影使用。
- **成员与作品管理**：内置 SQLite 成员体系，需登录方可使用生成器及 AI 代理接口；每位教师拥有独立的个人作品库（`/api/demos`）。
- **双模式认证**：
  - `local`（本地模式）：支持独立教师注册、本地登录与后台创建成员/班级（远程服务器默认使用此模式）。
  - `platform`（平台对接模式）：复用「个性化学习平台」教师账号（支持 `teacher` 与 `subject_teacher`，拒绝学生/家长/平台管理员）及单点跳转登录，仅保留本地超级管理员用于后台维护。

## 初始超级管理员账号

系统首次初始化数据库时会自动创建本地超级管理员（两种模式均保留本地登录）：

- **用户名**：`admin`
- **初始密码**：`Admin@123456`（也可通过环境变量 `INIT_ADMIN_PASSWORD` 指定）
- 登录后顶部会提示修改初始密码，请首次进入后立即修改。

> **安全说明**：在 `platform` 模式下，单点自动认领旧账号要求「用户名 + 教师角色 + 真实姓名全等」。若某位教师在平台尚未注册且平台开放注册，存在被他人抢注同名同姓名账号的风险；如对存量历史数据有更高安全要求，建议关闭自动认领并在 `/admin` 管理端手工执行「合并旧账号」。

## 默认大模型配置

| 项目 | 值 |
| --- | --- |
| API 端点 | `https://apihub.agnes-ai.com/v1` |
| 文本模型 | `Agnes-2.5-flash` |
| 图片模型 | `Agnes-Image-2.1-flash` |

## 本地开发运行

```bash
npm install
npm run dev
```

浏览器访问 http://localhost:3000 。开发环境变量可参考 `.env.example`，本地私有配置可写入 `.env.local`。

## 教师机部署与「个性化学习平台」对接流程（严格按顺序）

1. **备份数据目录**：如已有 `D:\docker\generate_singlepage\data`，先完整复制备份。
2. **部署 nginx 单点跳转页**：
   - 将仓库中的 `deploy/nginx-bridge/singlepage/index.html` 复制到教师机 `D:\nginx\html\singlepage\index.html`。
   - 备份 `D:\nginx\conf\nginx.conf`（例如 `nginx.conf.bak-YYYYMMDD`），在监听 `7669` 的平台学生端 `server` 块内、`location /` 之后加入：
     ```nginx
     location = /singlepage { return 302 /singlepage/; }
     location /singlepage/ {
         root  D:/nginx/html;
         index index.html;
         add_header Cache-Control "no-store" always;
     }
     ```
   - 务必使用**管理员身份打开命令提示符**执行：
     ```bat
     nginx.exe -t
     nginx.exe -s reload
     ```
     注意：非管理员终端执行 `nginx -s reload` 会静默失败并在 `logs\error.log` 报错 `Access is denied`。
3. **试运行验证（可选，推荐）**：
   - 运行 `deploy\trial-7907.bat`，在 `http://localhost:7907` 验证平台账号密码登录、角色拦截（学生/家长/平台 admin 应被拒）及管理端连接状态。
   - 验证完毕后执行 `docker rm -f generate_singlepage_trial` 清理试运行容器。
4. **正式部署（`redeploy.bat`）**：
   - 双击或终端运行 `redeploy.bat`（默认配置 `AUTH_MODE=platform`、`PLATFORM_SSO_ENABLED=true`，接入 `mynet` 网络，自动在 `D:\docker\generate_singlepage\data\.env` 生成 48 字节随机 `JWT_SECRET`）。
   - 注意：Docker `--env-file` 必须使用裸 `KEY=VALUE` 格式，**切勿加引号**。
5. **通知教师前先在 `/admin` 完成对齐**：
   - 使用本地超级管理员 `admin` 登录 `http://localhost:7906/login`，进入右上角「成员与平台管理」（`/admin`）。
   - 先点击「检测平台连接」确认正常；若有历史本地班级，**必须在任何平台教师登录之前**完成「班级对齐」，再对未自动认领的旧账号执行「合并旧账号」。
6. **正式入口**：
   - 教师单点入口：`http://192.168.123.3:7669/singlepage/`（需先在平台登录教师账号）。
   - 本地回滚方法：将 `redeploy.bat` 中的 `AUTH_MODE` 改回 `local` 重新运行即可。

## 远程服务器部署

运行 `upload2remote.bat` 可将镜像打包并通过 SCP 上传至远程服务器 `172.29.173.42:7906`，自动挂载 `/bak/docker/generate_singlepage/data:/app/data` 并生成持久 `JWT_SECRET`，保持 `AUTH_MODE=local` 独立运行模式。

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 生产构建 |
| `npm run start` | 启动生产服务器 |
| `npm run lint` | ESLint 检查 |
