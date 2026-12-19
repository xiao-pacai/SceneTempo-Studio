@echo off
setlocal
title SceneTempo Studio
cd /d "%~dp0"
set "NODE=node.exe"
if exist "%LOCALAPPDATA%\Programs\NodeJS\node-v22.23.5-win-x64\node.exe" set "NODE=%LOCALAPPDATA%\Programs\NodeJS\node-v22.23.5-win-x64\node.exe"
"%NODE%" studio/launch.mjs
if errorlevel 1 pause
