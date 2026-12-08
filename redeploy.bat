@echo off
setlocal EnableDelayedExpansion

echo ========================================
echo generate_singlepage - Docker Deploy (Windows)
echo ========================================
echo.

set "CONTAINER_NAME=generate_singlepage"
set "IMAGE_NAME=generate_singlepage:latest"
set "HOST_PORT=7906"
set "DATA_DIR=D:\docker\generate_singlepage\data"
set "ENV_FILE=%DATA_DIR%\.env"

set "AUTH_MODE=platform"
set "PLATFORM_NETWORK=mynet"
set "PLATFORM_BASE_URL=http://adaptive-learning-backend:3000"
set "PLATFORM_WEB_URL=http://192.168.123.3:7669"
set "PLATFORM_SSO_ENABLED=true"
set "PLATFORM_STUDENT_DIRECT_LOGIN=deny"

echo [1/5] Checking Docker network %PLATFORM_NETWORK%...
docker network inspect %PLATFORM_NETWORK% >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker network %PLATFORM_NETWORK% not found.
    echo Please start personlearning platform first, or check PLATFORM_NETWORK.
    pause
    exit /b 1
)
echo Network %PLATFORM_NETWORK% is ready.
echo.

echo [2/5] Preparing data directory and JWT_SECRET env file...
if not exist "%DATA_DIR%" mkdir "%DATA_DIR%"
if not exist "%ENV_FILE%" (
    powershell -NoProfile -Command "$b=New-Object byte[] 48; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); 'JWT_SECRET=' + ([System.BitConverter]::ToString($b) -replace '-','').ToLower()" > "%ENV_FILE%"
    if errorlevel 1 (
        echo [ERROR] Failed to generate %ENV_FILE%.
        pause
        exit /b 1
    )
    echo Generated new JWT_SECRET in %ENV_FILE%
) else (
    echo Using existing env file: %ENV_FILE%
)
echo.

echo [3/5] Building Docker image %IMAGE_NAME%...
docker build -t %IMAGE_NAME% .
if errorlevel 1 (
    echo [ERROR] Docker build failed.
    pause
    exit /b 1
)
echo Build succeeded.
echo.

echo [4/5] Stopping and removing old container...
docker stop %CONTAINER_NAME% >nul 2>&1
docker rm %CONTAINER_NAME% >nul 2>&1
for /f "tokens=*" %%i in ('docker images generate_singlepage -q --filter "dangling=true" 2^>nul') do docker rmi %%i >nul 2>&1
echo Cleanup done.
echo.

echo [5/5] Starting new container on port %HOST_PORT%...
docker run -d --name %CONTAINER_NAME% -p %HOST_PORT%:3000 ^
  --network %PLATFORM_NETWORK% ^
  -v "%DATA_DIR%:/app/data" ^
  --env-file "%ENV_FILE%" ^
  -e NODE_ENV=production ^
  -e PORT=3000 ^
  -e DATA_DIR=/app/data ^
  -e AUTH_MODE=%AUTH_MODE% ^
  -e PLATFORM_BASE_URL=%PLATFORM_BASE_URL% ^
  -e PLATFORM_WEB_URL=%PLATFORM_WEB_URL% ^
  -e PLATFORM_SSO_ENABLED=%PLATFORM_SSO_ENABLED% ^
  -e PLATFORM_STUDENT_DIRECT_LOGIN=%PLATFORM_STUDENT_DIRECT_LOGIN% ^
  -e AGNES_API_BASE_URL=https://apihub.agnes-ai.com/v1 ^
  -e AGNES_API_KEY=sk-vWM7RHG5n7bljBNi3GgHfygxqiKlUYrPWZLLSUByIGm4BiM9 ^
  -e AGNES_TEXT_MODEL=Agnes-2.5-flash ^
  -e AGNES_IMAGE_MODEL=Agnes-Image-2.1-flash ^
  --restart unless-stopped %IMAGE_NAME%

if errorlevel 1 (
    echo [ERROR] Failed to start container %CONTAINER_NAME%.
    pause
    exit /b 1
)

echo.
echo [VERIFY] Waiting 3 seconds...
timeout /t 3 /nobreak >nul
docker ps | findstr %CONTAINER_NAME%
echo.

echo ========================================
echo Deploy Succeeded
echo ========================================
echo Auth Mode   : %AUTH_MODE%
echo SSO Enabled : %PLATFORM_SSO_ENABLED%
echo Local URL   : http://localhost:%HOST_PORT%
echo Platform SSO: %PLATFORM_WEB_URL%/singlepage/
echo Data Volume : %DATA_DIR%
echo ========================================
echo.
pause
