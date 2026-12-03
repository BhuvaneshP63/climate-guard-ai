@echo off
cd /d "%~dp0ClimateGuard"
call npm.cmd --prefix frontend run build
if errorlevel 1 goto failed
powershell.exe -NoProfile -File "%~dp0ClimateGuard\ml\start-ui.ps1"
:failed
if errorlevel 1 pause
