@echo off
setlocal
cd /d "%~dp0.." || exit /b 1
set "ROOT=%CD%"
set "HOST=127.0.0.1"
set "PORT=8090"
set "DATA_DIR=%CD%\data-dev"
set "MAHJONG_PORT=0"
set "ADMIN_SOCKET="
set "TEACHER_URL=http://%HOST%:%PORT%/td"
echo Teacher TD  %TEACHER_URL%
echo Keep this window open while playing. Press Ctrl+C to stop.
node.exe --input-type=module -e "import './server/server.mjs'; import { execFile } from 'node:child_process'; setImmediate(() => execFile('explorer.exe', [process.env.TEACHER_URL]));"
if errorlevel 1 pause
