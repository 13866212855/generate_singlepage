@echo off
setlocal EnableDelayedExpansion

echo ========================================
echo generate_singlepage - Trial Container (Port 7907)
echo ========================================
echo WARNING: Make sure nobody is writing to production data before copying.
echo.

set "TRIAL_CONTAINER=generate_singlepage_trial"
set "TRIAL_IMAGE=generate_singlepage:trial"
set "TRIAL_PORT=7907"
set "PROD_DATA_DIR=D:\docker\generate_singlepage\data"
set "TRIAL_DATA_DIR=D:\docker\generate_singlepage\data_trial"
set "PLATFORM_NETWORK=mynet"
set "TRIAL_SECRET=trial-only-public-secret-do-not-use-in-prod-7907"

docker network inspect %PLATFORM_NETWORK% >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker network %PLATFORM_NETWORK% not found.
    pause
    exit /b 1
)

echo [1/4] Building trial Docker image %TRIAL_IMAGE%...
docker build -t %TRIAL_IMAGE% .
if errorlevel 1 (
    echo [ERROR] Trial Docker build failed.
    pause
    exit /b 1
)

echo [2/4] Copying data directory to %TRIAL_DATA_DIR%...
if exist "%PROD_DATA_DIR%" (
    if not exist "%TRIAL_DATA_DIR%" mkdir "%TRIAL_DATA_DIR%"
    robocopy "%PROD_DATA_DIR%" "%TRIAL_DATA_DIR%" /E /NFL /NDL /NJH /NJS >nul
    if errorlevel 8 (
        echo [ERROR] robocopy failed with exit code >= 8.
        pause
        exit /b 1
    )
) else (
    if not exist "%TRIAL_DATA_DIR%" mkdir "%TRIAL_DATA_DIR%"
)

echo [3/4] Removing previous trial container if any...
docker stop %TRIAL_CONTAINER% >nul 2>&1
docker rm %TRIAL_CONTAINER% >nul 2>&1

echo [4/4] Starting trial container on port %TRIAL_PORT% (SSO disabled)...
docker run -d --name %TRIAL_CONTAINER% -p %TRIAL_PORT%:3000 ^
  --network %PLATFORM_NETWORK% ^
  -v "%TRIAL_DATA_DIR%:/app/data" ^
  -e NODE_ENV=production ^
  -e PORT=3000 ^
  -e DATA_DIR=/app/data ^
  -e JWT_SECRET=%TRIAL_SECRET% ^
  -e AUTH_MODE=platform ^
  -e PLATFORM_BASE_URL=http://adaptive-learning-backend:3000 ^
  -e PLATFORM_WEB_URL=http://192.168.123.3:7669 ^
  -e PLATFORM_SSO_ENABLED=false ^
  -e PLATFORM_STUDENT_DIRECT_LOGIN=deny ^
  -e AGNES_API_BASE_URL=https://apihub.agnes-ai.com/v1 ^
  -e AGNES_API_KEY=sk-vWM7RHG5n7bljBNi3GgHfygxqiKlUYrPWZLLSUByIGm4BiM9 ^
  -e AGNES_TEXT_MODEL=Agnes-2.5-flash ^
  -e AGNES_IMAGE_MODEL=Agnes-Image-2.1-flash ^
  %TRIAL_IMAGE%

if errorlevel 1 (
    echo [ERROR] Failed to start trial container.
    pause
    exit /b 1
)

echo.
echo ========================================
echo Trial Container Started
echo ========================================
echo Trial URL : http://localhost:%TRIAL_PORT%
echo Admin URL : http://localhost:%TRIAL_PORT%/admin
echo IMPORTANT : After verification, remove trial container with:
echo   docker rm -f %TRIAL_CONTAINER%
echo ========================================
echo.
pause
