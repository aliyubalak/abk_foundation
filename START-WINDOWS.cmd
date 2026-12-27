@echo off
setlocal
cd /d "%~dp0"
title ABK Foundation - Private review
where node >nul 2>&1
if errorlevel 1 goto neednode
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)"
if errorlevel 1 goto neednode
if not exist "dist\server.cjs" goto extract
set "ABK_ORIGIN="
set "ABK_PUBLIC=0"
set "ABK_PROXY=0"
set "ABK_BIND_ALL=0"
set "ABK_DATA_DIR=%~dp0data"
set "PORT=3210"
echo ABK Foundation - private review on this computer
echo Keep this window open. Press Ctrl+C to stop the website.
echo If the browser does not open, visit http://127.0.0.1:3210/portal
echo.
node dist\server.cjs --open
if errorlevel 1 echo See START-HERE.txt for help.
goto done
:neednode
echo Install Node.js 24 LTS or newer from https://nodejs.org/en/download
echo Then close this window and run START-WINDOWS.cmd again.
goto done
:extract
echo First extract the whole ZIP and open START-WINDOWS.cmd from the extracted folder.
:done
pause
endlocal
