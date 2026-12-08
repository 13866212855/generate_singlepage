@echo off
chcp 65001 >nul
echo ========================================
echo generate_singlepage - Docker 本地部署脚本 (Windows)
echo ========================================
echo.

:: 设置统一的数据存储目录（根据项目名字段设定）
set "DATA_DIR=D:\docker\generate_singlepage\data"

echo [1/4] 正在构建 Docker 镜像...
docker build -t generate_singlepage:latest .
if errorlevel 1 (
    echo [错误] Docker 镜像构建失败，部署中止。
    pause
    exit /b 1
)
echo 构建成功。
echo.

echo [2/4] 正在停止并移除旧容器...
docker stop generate_singlepage 2>nul
docker rm generate_singlepage 2>nul
echo 完成。
echo.

echo [3/4] 正在清理悬空镜像...
for /f "tokens=*" %%i in ('docker images generate_singlepage -q --filter "dangling=true" 2^>nul') do docker rmi %%i 2>nul
echo 完成。
echo.

echo [4/4] 正在启动新容器...
if not exist "%DATA_DIR%" ( mkdir "%DATA_DIR%" )

:: 启动容器（端口 7906:3000，并注入统一大模型参数）
docker run -d --name generate_singlepage -p 7906:3000 ^
  -e NODE_ENV=production ^
  -e PORT=3000 ^
  -e AGNES_API_BASE_URL=https://apihub.agnes-ai.com/v1 ^
  -e AGNES_API_KEY=sk-vWM7RHG5n7bljBNi3GgHfygxqiKlUYrPWZLLSUByIGm4BiM9 ^
  -e AGNES_TEXT_MODEL=Agnes-2.5-flash ^
  -e AGNES_IMAGE_MODEL=Agnes-Image-2.1-flash ^
  --restart unless-stopped generate_singlepage:latest

if errorlevel 1 (
    echo [错误] Docker 容器启动失败。
    pause
    exit /b 1
)
echo.

echo [验证] 等待 3 秒后检查容器运行状态...
timeout /t 3 /nobreak >nul
docker ps | findstr generate_singlepage
echo.

echo ========================================
echo 部署成功！
echo ========================================
echo 访问地址: http://localhost:7906
echo ========================================
echo.
pause
