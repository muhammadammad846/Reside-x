@echo off
title ResideX
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get it from https://nodejs.org and run this again.
  pause
  exit /b 1
)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 (
  echo ResideX needs Node.js 22.13 or newer. Get it from https://nodejs.org and run this again.
  pause
  exit /b 1
)
echo Checking packages. The first run can take a few minutes...
call npm install --no-audit --no-fund
if errorlevel 1 goto failed
call npm run setup
if errorlevel 1 goto failed
echo Preparing the app...
call npm run build
if errorlevel 1 goto failed
echo.
echo Starting ResideX. Keep this window open. Close it to stop the app.
start "" /b cmd /c "ping -n 5 127.0.0.1 >nul & start http://localhost:3000"
call npm start -- -p 3000
echo.
echo ResideX has stopped. If you see EADDRINUSE above, another program is using port 3000.
pause
exit /b 0

:failed
echo.
echo Something went wrong. See the message above.
pause
exit /b 1
