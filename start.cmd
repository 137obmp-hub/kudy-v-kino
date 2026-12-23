@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 24 or newer is required: https://nodejs.org & pause & exit /b 1)
start "" http://localhost:8765
node server.js
pause
