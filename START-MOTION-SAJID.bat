@echo off
title Motion Sajid v2.0 Studio
cd /d "%~dp0"
echo ============================================
echo   Starting Motion Sajid v2.0 (UI + Backend)
echo ============================================
where node >nul 2>nul
if errorlevel 1 goto NO_NODE
if exist "node_modules" goto RUN_APP
echo First-time setup: Installing packages...
call npm install
if errorlevel 1 goto INSTALL_ERR
:RUN_APP
if not exist ".env" echo [NOTE] Create a .env file from .env.example with ADMIN_USERNAME, ADMIN_PASSWORD, and JWT_SECRET.
echo Launching Motion Sajid v2.0 in your browser...
call npm run dev
pause
goto END
:NO_NODE
echo [ERROR] Node.js is not installed. Install LTS from https://nodejs.org/
pause
goto END
:INSTALL_ERR
echo [ERROR] npm install failed.
pause
:END
