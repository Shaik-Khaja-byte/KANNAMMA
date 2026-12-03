@echo off
setlocal
cd /d "%~dp0nextjs-app"

echo ===================================================
echo   Kannamma Maternal Healthcare OS - Quick Launcher
echo ===================================================

if not exist ".env.local" (
  if exist ".env.example" (
    copy ".env.example" ".env.local" >nul
    echo [INFO] Created nextjs-app\.env.local from .env.example.
    echo [INFO] If MySQL has a password, update DB_PASSWORD in nextjs-app\.env.local.
  )
)

if not exist "node_modules" (
  echo [1/3] Installing npm dependencies...
  call npm install
  if errorlevel 1 goto :error
) else (
  echo [1/3] Dependencies already installed.
)

echo [2/3] Syncing MySQL database and migrations...
node scripts\setup-all.js
if errorlevel 1 (
  echo.
  echo [WARN] Database setup failed. Make sure MySQL 8.0 is running and DB_PASSWORD in nextjs-app\.env.local is correct.
  pause
  exit /b 1
)

echo [3/3] Starting Kannamma on http://localhost:3000 ...
start "" http://localhost:3000/
call npm run dev
goto :eof

:error
echo.
echo [ERROR] Launcher stopped due to an error.
pause
exit /b 1
