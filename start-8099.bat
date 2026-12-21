@echo off
setlocal
cd /d "%~dp0"
echo.
echo   LI SHIYAN - Dunhuang Celestial  ^|  serving on port 8099
echo   Open:  http://localhost:8099    (LAN: http://YOUR-IP:8099)
echo   Press Ctrl+C to stop.
echo.

where node >nul 2>nul
if not errorlevel 1 (
  node deploy\server.js
  goto :eof
)

where python >nul 2>nul
if not errorlevel 1 (
  python -m http.server 8099
  goto :eof
)

echo Neither Node.js nor Python was found. Please install Node.js 18+ or Python 3.
pause
