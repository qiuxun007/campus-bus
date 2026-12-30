@echo off
chcp 65001 >nul
cd /d "%~dp0"
node tools\tunnel\demo.mjs %*
if errorlevel 1 pause
