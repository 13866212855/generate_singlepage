@echo off
chcp 65001 >nul

REM ====== 可配置变量 ======
set IMAGE_NAME=generate_singlepage
set CONTAINER_NAME=generate_singlepage
set CONTAINER_PORT=7906
set INTERNAL_PORT=3000
set VOLUME_MOUNT=

set TAR_DIR=d:\temp\tar
set TAR_FILE=%TAR_DIR%\%IMAGE_NAME%.tar

set REMOTE_USER=gpzx
set REMOTE_HOST=172.29.173.42
set REMOTE_PASSWORD=9520111
set REMOTE_TAR_DIR=/bak/tar
set NETWORK_NAME=mynet

echo ========================================================
echo   正在部署 %IMAGE_NAME% 到远程服务器 %REMOTE_HOST%
echo ========================================================
echo.

echo [Step 1/8] 检查 MCP Server 生成脚本（若存在则执行）...
if exist "skills\my_create_mcp\my_create_mcp.js" (
    node skills\my_create_mcp\my_create_mcp.js
    if errorlevel 1 (
        echo [错误] MCP Server 生成脚本执行失败！
        pause
        exit /b 1
    )
) else (
    echo [信息] 未找到 MCP Server 生成脚本，跳过。
)
echo.

echo [Step 2/8] 检查本地临时目录...
if not exist "%TAR_DIR%" (
    mkdir "%TAR_DIR%"
    echo 已创建目录: %TAR_DIR%
) else (
    echo 目录已存在: %TAR_DIR%
)
echo.

echo [Step 3/8] 本地构建 Docker 镜像...
docker build -t %IMAGE_NAME% .
if errorlevel 1 (
    echo [错误] 本地 Docker 镜像构建失败！
    pause
    exit /b 1
)
echo [成功] Docker 镜像构建完成！
echo.

echo [Step 4/8] 将 Docker 镜像保存为 tar 包...
docker save -o "%TAR_FILE%" %IMAGE_NAME%
if errorlevel 1 (
    echo [错误] Docker 镜像保存失败！
    pause
    exit /b 1
)
echo [成功] 镜像已保存至 %TAR_FILE%
echo.

echo [Step 5/8] 上传镜像 tar 包到远程服务器...
echo 目标: %REMOTE_USER%@%REMOTE_HOST%:%REMOTE_TAR_DIR%/
echo 提示: 如提示输入密码，请输入: %REMOTE_PASSWORD%
scp "%TAR_FILE%" %REMOTE_USER%@%REMOTE_HOST%:%REMOTE_TAR_DIR%/
if errorlevel 1 (
    echo [错误] SCP 上传失败！请检查 OpenSSH 客户端及远程服务器连通性。
    pause
    exit /b 1
)
echo [成功] 文件上传成功！
echo.

echo [Step 6/8] 在远程服务器加载镜像...
ssh %REMOTE_USER%@%REMOTE_HOST% "docker load -i %REMOTE_TAR_DIR%/%IMAGE_NAME%.tar"
if errorlevel 1 (
    echo [错误] 远程 docker load 失败！
    pause
    exit /b 1
)
echo [成功] 远程镜像加载成功！
echo.

echo [Step 7/8] 准备远程数据目录与权限...
ssh %REMOTE_USER%@%REMOTE_HOST% "mkdir -p /bak/docker/%CONTAINER_NAME% && chmod -R 777 /bak/docker/%CONTAINER_NAME%"
if errorlevel 1 (
    echo [警告] 远程目录准备遇到问题，继续执行...
) else (
    echo [成功] 远程数据目录准备完成！
)
echo.

echo [Step 8/8] 停止旧容器并启动新容器...
ssh %REMOTE_USER%@%REMOTE_HOST% "docker stop %CONTAINER_NAME% 2>/dev/null || true; docker rm %CONTAINER_NAME% 2>/dev/null || true; docker run -d --name %CONTAINER_NAME% -p %CONTAINER_PORT%:%INTERNAL_PORT% %VOLUME_MOUNT% -e NODE_ENV=production -e PORT=3000 -e AGNES_API_BASE_URL=https://apihub.agnes-ai.com/v1 -e AGNES_API_KEY=sk-vWM7RHG5n7bljBNi3GgHfygxqiKlUYrPWZLLSUByIGm4BiM9 -e AGNES_TEXT_MODEL=Agnes-2.5-flash -e AGNES_IMAGE_MODEL=Agnes-Image-2.1-flash --network=%NETWORK_NAME% --restart unless-stopped %IMAGE_NAME%"
if errorlevel 1 (
    echo [错误] 远程容器启动失败！
    pause
    exit /b 1
)
echo [成功] 远程容器启动成功！
echo.

echo [验证] 等待 3 秒后检查容器状态...
timeout /t 3 /nobreak >nul
ssh %REMOTE_USER%@%REMOTE_HOST% "docker ps | grep %CONTAINER_NAME%"
echo.

echo ========================================================
echo   部署完成！
echo ========================================================
echo 镜像名称: %IMAGE_NAME%
echo 容器名称: %CONTAINER_NAME%
echo 访问地址: http://%REMOTE_HOST%:%CONTAINER_PORT%
echo 远程 tar : %REMOTE_HOST%:%REMOTE_TAR_DIR%/%IMAGE_NAME%.tar
echo.
pause
