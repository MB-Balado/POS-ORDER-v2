@echo off
cd /d "%~dp0"
echo Memulakan POS Order Pro di http://localhost:8787 ...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
pause
