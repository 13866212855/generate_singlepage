# 课点工坊 · 知识点单页教学演示生成器

一个面向中小学、中职与高中教师的 AI 单页互动教学演示生成器。输入知识点后，可一键调用大模型生成离线可传播的 HTML 微型互动实验室，支持文本增量修改、教学配图生成与离线嵌入导出。

## 功能特性

- **知识点单页生成**：填写学段、学科、知识点与教学要求，调用文本大模型流式生成完整单页互动 HTML。
- **增量修改**：对已生成的页面用自然语言追加修改指令，模型按上下文增量升级，不重头生成。
- **教学配图**：调用图片大模型生成教学示意图，自动智能优化（最长边不超过 1200px、转 WebP 高质量压缩），可一键内联嵌入 HTML，离线双击打开依然可见。
- **离线导出**：生成的单页 HTML 自包含样式与脚本，可直接保存、传播、投影使用。
- **双协议支持**：默认使用 OpenAI 兼容的 Agnes AI Hub，也可在「模型设置」切换为 Gemini 协议或填入自有 API Key 与模型名（仅保存在当前浏览器本地）。
- **历史记录**：生成记录保存在浏览器本地，可随时回溯。

## 默认模型配置

| 项目 | 值 |
| --- | --- |
| API 端点 | `https://apihub.agnes-ai.com/v1` |
| 文本模型 | `Agnes-2.5-flash` |
| 图片模型 | `Agnes-Image-2.1-flash` |

API Key 已内置于服务端与部署环境变量中，开箱即用，无需用户再次填写。如需覆盖，可在「模型设置」面板中填写，或设置环境变量 `AGNES_API_KEY` / `AGNES_TEXT_MODEL` / `AGNES_IMAGE_MODEL`。

## 本地开发运行

```bash
npm install
npm run dev
```

浏览器访问 http://localhost:3000 。开发环境变量可参考 `.env.example`，本地私有配置可写入 `.env.local`（已被 Git 与 Docker 忽略）。

## Docker 本地部署

在项目根目录双击运行 `redeploy.bat`，脚本会自动完成：

1. 构建镜像 `generate_singlepage:latest`
2. 停止并移除同名旧容器
3. 清理悬空镜像
4. 以 `7906:3000` 端口映射启动容器 `generate_singlepage`，并注入大模型环境变量

部署成功后访问 **http://localhost:7906** 。

也可手动执行：

```bash
docker build -t generate_singlepage:latest .
docker run -d --name generate_singlepage -p 7906:3000 --restart unless-stopped generate_singlepage:latest
```

## 远程服务器部署

双击运行 `upload2remote.bat`，脚本会本地构建镜像 → 保存为 tar → 通过 SCP 上传至远程服务器 `172.29.173.42` → 远程加载镜像 → 停旧容器、启动新容器，并接入 `mynet` 网络。远程访问地址为 `http://172.29.173.42:7906` 。

远程目标信息在脚本顶部的「可配置变量」区域修改。首次使用需确保本机已安装 OpenSSH 客户端，且远程用户具备 Docker 权限。

## 项目结构

```text
app/api/generate/         文本流式生成代理（SSE）
app/api/generate-image/   图片生成代理（转 base64 内联）
lib/ai-client.ts          默认模型配置 + 生成逻辑 + 图片智能优化
components/               交互界面
Dockerfile / Dockerbak.txt 容器构建定义（两份内容一致）
redeploy.bat              本地一键部署
upload2remote.bat         远程一键部署
.dockerignore             构建排除规则
```

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 生产构建 |
| `npm run start` | 启动生产服务器 |
| `npm run lint` | ESLint 检查 |
