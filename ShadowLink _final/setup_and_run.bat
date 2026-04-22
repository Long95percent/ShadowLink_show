@echo off
setlocal enabledelayedexpansion
chcp 65001 > nul 2>&1
title ShadowLink — One-Click Setup ^& Launch

echo.
echo  ╔══════════════════════════════════════════╗
echo  ║   ShadowLink AI Platform                 ║
echo  ║   One-Click Setup ^& Launch               ║
echo  ╚══════════════════════════════════════════╝
echo.

REM ── Resolve project root ──
set "ROOT=%~dp0"
set "AI_DIR=%ROOT%shadowlink-ai"
set "WEB_DIR=%ROOT%shadowlink-web"
set "SERVER_DIR=%ROOT%shadowlink-server"
set "ENV_FILE=%ROOT%.env"
set "SETUP_MARKER=%ROOT%.setup_ok"

REM ══════════════════════════════════════════
REM  Phase 1: Environment Validation
REM ══════════════════════════════════════════

echo  [Phase 1] Checking prerequisites...
echo.

set "ERRORS=0"

REM ── Detect Python ──
set "PYTHON="

REM 1) Project-local venv
if exist "%AI_DIR%\.venv\Scripts\python.exe" (
    set "PYTHON=%AI_DIR%\.venv\Scripts\python.exe"
    goto :found_python
)

REM 2) Root-level venv
if exist "%ROOT%.venv\Scripts\python.exe" (
    set "PYTHON=%ROOT%.venv\Scripts\python.exe"
    goto :found_python
)

REM 3) Common conda locations
for %%D in (
    "%USERPROFILE%\anaconda3\envs\shadowlink\python.exe"
    "%USERPROFILE%\miniconda3\envs\shadowlink\python.exe"
    "C:\ProgramData\anaconda3\envs\shadowlink\python.exe"
    "C:\ProgramData\miniconda3\envs\shadowlink\python.exe"
    "%USERPROFILE%\anaconda3\python.exe"
    "%USERPROFILE%\miniconda3\python.exe"
) do (
    if exist %%D (
        set "PYTHON=%%~D"
        goto :found_python
    )
)

REM 4) System PATH
where python >nul 2>&1
if !errorlevel! equ 0 (
    set "PYTHON=python"
    goto :found_python
)

echo  [X] Python not found!
echo      Install Python 3.10+ from: https://www.python.org/downloads/
echo      Or create a conda env:  conda create -n shadowlink python=3.11
echo      Or create a venv:       python -m venv %AI_DIR%\.venv
set /a ERRORS+=1
goto :check_node

:found_python
REM Verify Python version >= 3.10
for /f "tokens=2 delims= " %%v in ('"!PYTHON!" --version 2^>^&1') do set "PY_VER=%%v"
echo  [OK] Python %PY_VER% — !PYTHON!

REM ── Detect Node.js ──
:check_node
where node >nul 2>&1
if !errorlevel! neq 0 (
    echo  [X] Node.js not found!
    echo      Install Node.js 18+ from: https://nodejs.org/
    set /a ERRORS+=1
    goto :check_java
)
for /f "tokens=*" %%v in ('node --version 2^>nul') do set "NODE_VER=%%v"
echo  [OK] Node.js %NODE_VER%

REM ── Detect Java ──
:check_java
where java >nul 2>&1
if !errorlevel! neq 0 (
    echo  [X] Java not found!
    echo      Install Java 21+ (Eclipse Temurin recommended):
    echo      https://adoptium.net/temurin/releases/
    set /a ERRORS+=1
    goto :check_done
)
for /f "tokens=3 delims= " %%v in ('java -version 2^>^&1 ^| findstr /i "version"') do set "JAVA_VER=%%~v"
echo  [OK] Java %JAVA_VER%

:check_done
echo.

if !ERRORS! gtr 0 (
    echo  ════════════════════════════════════════
    echo  !ERRORS! prerequisite(s) missing. Please install them and re-run.
    echo  ════════════════════════════════════════
    echo.
    pause
    exit /b 1
)

REM ── Validate project directories ──
if not exist "%AI_DIR%\app\main.py" (
    echo  [X] Python AI service not found at %AI_DIR%
    pause
    exit /b 1
)
if not exist "%WEB_DIR%\package.json" (
    echo  [X] Web frontend not found at %WEB_DIR%
    pause
    exit /b 1
)
if not exist "%SERVER_DIR%\pom.xml" (
    echo  [X] Java server not found at %SERVER_DIR%
    pause
    exit /b 1
)

REM ══════════════════════════════════════════
REM  Phase 2: First-Run Setup
REM ══════════════════════════════════════════

if exist "%SETUP_MARKER%" (
    echo  [Phase 2] Setup already completed — skipping.
    echo           (Delete .setup_ok to force re-setup)
    echo.
    goto :configure_env
)

echo  [Phase 2] First-run setup (this may take a few minutes)...
echo.

REM ── Install Python dependencies ──
echo  [2.1] Installing Python AI dependencies...
"!PYTHON!" -m pip install -e "%AI_DIR%" --quiet 2>nul
if !errorlevel! equ 0 (
    echo        Done.
) else (
    echo        [WARN] pip install had issues, but continuing...
)

REM ── Install Node dependencies ──
echo  [2.2] Installing frontend dependencies...
cd /d "%WEB_DIR%"
call npm install --silent 2>nul
if !errorlevel! equ 0 (
    echo        Done.
) else (
    echo        [WARN] npm install had issues, but continuing...
)

REM ── Build Java backend (first time) ──
echo  [2.3] Building Java backend (first build takes ~2-3 minutes)...
cd /d "%SERVER_DIR%"
if exist "shadowlink-starter\target" (
    echo        Found existing build — skipping Maven build.
) else (
    call mvnw.cmd clean install -DskipTests -q 2>nul
    if !errorlevel! equ 0 (
        echo        Done.
    ) else (
        echo        [WARN] Maven build had issues. Java Gateway may not start.
    )
)

REM ── Create setup marker ──
echo ok > "%SETUP_MARKER%"
echo.
echo  [OK] First-run setup complete!
echo.

REM ══════════════════════════════════════════
REM  LLM Configuration
REM ══════════════════════════════════════════

:configure_env
if exist "%ENV_FILE%" (
    echo  [Config] .env file found — using existing LLM configuration.
    echo           (Edit .env or use Settings page to change)
    echo.
    goto :launch
)

echo.
echo  ┌─────────────────────────────────────────┐
echo  │  LLM API Configuration (First Time)     │
echo  │                                         │
echo  │  ShadowLink needs an LLM API to work.   │
echo  │  Supports OpenAI, DeepSeek, or any      │
echo  │  OpenAI-compatible API.                  │
echo  │                                         │
echo  │  You can also skip this and configure    │
echo  │  later in Settings page.                 │
echo  └─────────────────────────────────────────┘
echo.

set "LLM_BASE_URL=https://api.openai.com/v1"
set "LLM_API_KEY="
set "LLM_MODEL=gpt-4o"

set /p "CONFIGURE_NOW=  Configure LLM now? (Y/n): "
if /i "!CONFIGURE_NOW!"=="n" (
    echo.
    echo  Skipped. You can configure in Settings page after startup.
    echo.
    goto :write_env_defaults
)

echo.
set /p "LLM_BASE_URL=  API Base URL [https://api.openai.com/v1]: " || set "LLM_BASE_URL=https://api.openai.com/v1"
set /p "LLM_API_KEY=  API Key: "
set /p "LLM_MODEL=  Model name [gpt-4o]: " || set "LLM_MODEL=gpt-4o"

if "!LLM_BASE_URL!"=="" set "LLM_BASE_URL=https://api.openai.com/v1"
if "!LLM_MODEL!"=="" set "LLM_MODEL=gpt-4o"

echo.
echo  [OK] LLM Configuration:
echo       Base URL: !LLM_BASE_URL!
echo       API Key:  !LLM_API_KEY:~0,8!...
echo       Model:    !LLM_MODEL!
echo.

:write_env_defaults
(
    echo # ShadowLink Environment Configuration
    echo # Generated by setup_and_run.bat
    echo.
    echo SHADOWLINK_LLM_BASE_URL=!LLM_BASE_URL!
    echo SHADOWLINK_LLM_API_KEY=!LLM_API_KEY!
    echo SHADOWLINK_LLM_MODEL=!LLM_MODEL!
    echo.
    echo SPRING_PROFILES_ACTIVE=dev
) > "%ENV_FILE%"
echo  [OK] Configuration saved to .env

echo.

REM ══════════════════════════════════════════
REM  Phase 3: Launch Services
REM ══════════════════════════════════════════

:launch
echo  [Phase 3] Starting services...
echo.

REM ── Load .env if it exists ──
if exist "%ENV_FILE%" (
    for /f "usebackq tokens=1,* delims==" %%a in ("%ENV_FILE%") do (
        set "LINE=%%a"
        if not "!LINE:~0,1!"=="#" (
            if not "!LINE!"=="" (
                set "%%a=%%b"
            )
        )
    )
)

REM ── Start Python AI service (port 8000) ──
echo  [1/3] Starting AI service on port 8000...
cd /d "%AI_DIR%"
start "ShadowLink-AI" cmd /c "title ShadowLink AI Service [port 8000] && color 0A && "!PYTHON!" -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload && pause"

REM ── Start Java Gateway (port 8080) ──
echo  [2/3] Starting Java Gateway on port 8080...
cd /d "%SERVER_DIR%"
set "SPRING_PROFILES_ACTIVE=dev"
start "ShadowLink-Java" cmd /c "title ShadowLink Java Gateway [port 8080] && color 0E && set SPRING_PROFILES_ACTIVE=dev && cd shadowlink-starter && ..\mvnw.cmd spring-boot:run && pause"

REM ── Start React frontend (port 3000) ──
echo  [3/3] Starting web frontend on port 3000...
cd /d "%WEB_DIR%"
start "ShadowLink-Web" cmd /c "title ShadowLink Web [port 3000] && color 0B && npx vite --port 3000 && pause"

echo.
echo  Waiting for services to start...

REM ── Health check loop ──
set "AI_READY=0"
set "JAVA_READY=0"
set "ATTEMPTS=0"

:health_loop
if !ATTEMPTS! geq 30 goto :health_done

timeout /t 2 /nobreak > nul
set /a ATTEMPTS+=1

if !AI_READY! equ 0 (
    powershell -Command "try { $r = Invoke-WebRequest -Uri 'http://localhost:8000/health' -TimeoutSec 2 -UseBasicParsing; if($r.StatusCode -eq 200){'OK'} } catch {}" 2>nul | findstr "OK" >nul 2>&1
    if !errorlevel! equ 0 (
        set "AI_READY=1"
        echo   [OK] AI service is ready
    )
)

if !JAVA_READY! equ 0 (
    powershell -Command "try { $r = Invoke-WebRequest -Uri 'http://localhost:8080/actuator/health' -TimeoutSec 2 -UseBasicParsing; if($r.StatusCode -eq 200){'OK'} } catch {}" 2>nul | findstr "OK" >nul 2>&1
    if !errorlevel! equ 0 (
        set "JAVA_READY=1"
        echo   [OK] Java Gateway is ready
    )
)

if !AI_READY! equ 1 if !JAVA_READY! equ 1 goto :health_done

set /a REMAINING=60-ATTEMPTS*2
echo   ... waiting (!REMAINING!s remaining)

goto :health_loop

:health_done
echo.

if !AI_READY! equ 0 (
    echo  [WARN] AI service did not respond in time. It may still be starting.
)
if !JAVA_READY! equ 0 (
    echo  [WARN] Java Gateway did not respond in time. It may still be starting.
)

REM ── Open browser ──
echo  Opening browser...
start "" "http://localhost:3000"

echo.
echo  ╔══════════════════════════════════════════╗
echo  ║   ShadowLink is running!                 ║
echo  ║                                          ║
echo  ║   Frontend:   http://localhost:3000       ║
echo  ║   AI API:     http://localhost:8000       ║
echo  ║   Java API:   http://localhost:8080       ║
echo  ║   API Docs:   http://localhost:8000/docs  ║
echo  ║   H2 Console: http://localhost:8080/h2-console ║
echo  ║                                          ║
echo  ║   LLM config: Settings page or .env file ║
echo  ║                                          ║
echo  ║   Press any key to STOP all services.    ║
echo  ╚══════════════════════════════════════════╝
echo.

pause > nul

echo.
echo  Stopping all services...
taskkill /fi "WINDOWTITLE eq ShadowLink AI*" /f >nul 2>&1
taskkill /fi "WINDOWTITLE eq ShadowLink Java*" /f >nul 2>&1
taskkill /fi "WINDOWTITLE eq ShadowLink Web*" /f >nul 2>&1
echo  All services stopped. Goodbye!
timeout /t 2 /nobreak > nul
