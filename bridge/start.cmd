@echo off
chcp 65001 >nul
where node >nul 2>nul || (echo Chua co Node.js tren may nay. & pause & exit /b 1)
node "%~dp0..\start.mjs"
pause
