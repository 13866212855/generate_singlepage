@echo off
setlocal EnableDelayedExpansion

set IMAGE_NAME=generate_singlepage
set CONTAINER_NAME=generate_singlepage
set CONTAINER_PORT=7906
set INTERNAL_PORT=3000
set REMOTE_DATA_DIR=/bak/docker/%CONTAINER_NAME%/data

set TAR_DIR=d:\temp\tar
set TAR_FILE=%TAR_DIR%\%IMAGE_NAME%.tar

set REMOTE_USER=gpzx
set REMOTE_HOST=172.29.173.42
set REMOTE_PASSWORD=9520111
set REMOTE_TAR_DIR=/bak/tar
set NETWORK_NAME=mynet

echo ========================================================
echo   Deploying %IMAGE_NAME% to remote host %REMOTE_HOST%
echo ========================================================
echo.

echo [Step 1/8] Checking optional MCP generator script...
if exist "skills\my_create_mcp\my_create_mcp.js" (
    node skills\my_create_mcp\my_create_mcp.js
    if errorlevel 1 (
        echo [ERROR] MCP generator script failed.
        pause
        exit /b 1
    )
) else (
    echo [INFO] No MCP generator script found, skipping.
)
echo.

echo [Step 2/8] Checking local tar directory...
if not exist "%TAR_DIR%" (
    mkdir "%TAR_DIR%"
    echo Created directory: %TAR_DIR%
) else (
    echo Directory exists: %TAR_DIR%
)
echo.

echo [Step 3/8] Building local Docker image...
docker build -t %IMAGE_NAME% .
if errorlevel 1 (
    echo [ERROR] Local Docker build failed.
    pause
    exit /b 1
)
echo [OK] Docker image built.
echo.

echo [Step 4/8] Saving Docker image to tar...
docker save -o "%TAR_FILE%" %IMAGE_NAME%
if errorlevel 1 (
    echo [ERROR] Docker save failed.
    pause
    exit /b 1
)
echo [OK] Saved image to %TAR_FILE%
echo.

echo [Step 5/8] Uploading image tar to remote host...
echo Target: %REMOTE_USER%@%REMOTE_HOST%:%REMOTE_TAR_DIR%/
echo Note: Enter password if prompted: %REMOTE_PASSWORD%
scp "%TAR_FILE%" %REMOTE_USER%@%REMOTE_HOST%:%REMOTE_TAR_DIR%/
if errorlevel 1 (
    echo [ERROR] SCP upload failed.
    pause
    exit /b 1
)
echo [OK] Upload succeeded.
echo.

echo [Step 6/8] Loading Docker image on remote host...
ssh %REMOTE_USER%@%REMOTE_HOST% "docker load -i %REMOTE_TAR_DIR%/%IMAGE_NAME%.tar"
if errorlevel 1 (
    echo [ERROR] Remote docker load failed.
    pause
    exit /b 1
)
echo [OK] Remote docker load succeeded.
echo.

echo [Step 7/8] Preparing remote data directory and JWT_SECRET env...
ssh %REMOTE_USER%@%REMOTE_HOST% "mkdir -p %REMOTE_DATA_DIR% && chmod -R 777 /bak/docker/%CONTAINER_NAME% && if [ ! -f %REMOTE_DATA_DIR%/.env ]; then echo JWT_SECRET=$(head -c 48 /dev/urandom | od -An -tx1 | tr -d ' \n') > %REMOTE_DATA_DIR%/.env; fi"
if errorlevel 1 (
    echo [WARN] Remote directory preparation returned non-zero, continuing...
) else (
    echo [OK] Remote data directory and .env ready.
)
echo.

echo [Step 8/8] Restarting remote container with AUTH_MODE=local...
ssh %REMOTE_USER%@%REMOTE_HOST% "docker stop %CONTAINER_NAME% 2>/dev/null || true; docker rm %CONTAINER_NAME% 2>/dev/null || true; docker run -d --name %CONTAINER_NAME% -p %CONTAINER_PORT%:%INTERNAL_PORT% -v %REMOTE_DATA_DIR%:/app/data --env-file %REMOTE_DATA_DIR%/.env -e NODE_ENV=production -e PORT=3000 -e DATA_DIR=/app/data -e AUTH_MODE=local -e AGNES_API_BASE_URL=https://apihub.agnes-ai.com/v1 -e AGNES_API_KEY=sk-vWM7RHG5n7bljBNi3GgHfygxqiKlUYrPWZLLSUByIGm4BiM9 -e AGNES_TEXT_MODEL=Agnes-2.5-flash -e AGNES_IMAGE_MODEL=Agnes-Image-2.1-flash --network=%NETWORK_NAME% --restart unless-stopped %IMAGE_NAME%"
if errorlevel 1 (
    echo [ERROR] Remote container failed to start.
    pause
    exit /b 1
)
echo [OK] Remote container started.
echo.

echo [VERIFY] Waiting 3 seconds...
timeout /t 3 /nobreak >nul
ssh %REMOTE_USER%@%REMOTE_HOST% "docker ps | grep %CONTAINER_NAME%"
echo.

echo ========================================================
echo   Remote Deploy Completed (AUTH_MODE=local)
echo ========================================================
echo Image     : %IMAGE_NAME%
echo Container : %CONTAINER_NAME%
echo URL       : http://%REMOTE_HOST%:%CONTAINER_PORT%
echo Data Dir  : %REMOTE_DATA_DIR%
echo.
pause
