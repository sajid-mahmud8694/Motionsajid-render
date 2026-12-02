@echo off
title Deploy Motion Sajid v2.0 to Netlify (UI + Backend Functions)
cd /d "%~dp0"
echo ========================================================
echo   Deploying Motion Sajid v2.0 to Netlify (UI + Backend)
echo ========================================================
where node >nul 2>nul
if errorlevel 1 goto NO_NODE
if exist "node_modules" goto BUILD_APP
echo Installing packages...
call npm install
if errorlevel 1 goto ERR
:BUILD_APP
echo Building production UI...
call npm run build
if errorlevel 1 goto ERR
echo.
echo Deploying UI + Netlify Backend Functions to your Netlify site...
echo (First time: browser will open to log into Netlify, then pick your 'motionsajid' site)
echo.
call npx netlify-cli deploy --prod --build --skip-functions-cache
pause
goto END
:NO_NODE
echo [ERROR] Node.js not found. Install LTS from https://nodejs.org/
pause
goto END
:ERR
echo [ERROR] Build or deploy failed. Check the message above.
pause
:END
