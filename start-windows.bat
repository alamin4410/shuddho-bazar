@echo off
title Shuddho Bazar - Launcher
cd /d "%~dp0"

echo ===================================================
echo   Shuddho Bazar - Windows Full-Stack Launcher
echo ===================================================

if not exist "apps\api\node_modules" (
  echo [1/4] Installing backend dependencies for Windows...
  call npm --prefix apps\api install
)

if not exist "apps\web\node_modules" (
  echo [2/4] Installing frontend dependencies for Windows...
  call npm --prefix apps\web install
)

echo [3/4] Seeding / checking SQLite database...
node database\seed.mjs

echo [4/4] Starting Backend (5050) and Frontend (5173)...
start "Shuddho Bazar Backend (5050)" cmd /k "cd /d "%~dp0" && npm --prefix apps\api run dev"
start "Shuddho Bazar Frontend (5173)" cmd /k "cd /d "%~dp0" && npm --prefix apps\web run dev"

echo.
echo   Frontend:    http://localhost:5173/
echo   Admin Panel: http://localhost:5173/admin
echo   Backend API: http://localhost:5050/api/health
echo.
pause
