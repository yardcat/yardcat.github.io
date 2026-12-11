@echo off
setlocal
title Garden Admin - SSH
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0open-garden-admin.ps1"
if errorlevel 1 pause
