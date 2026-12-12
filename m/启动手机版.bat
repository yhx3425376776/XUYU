@echo off
chcp 65001 >nul
title 序屿 · 手机版
cd /d "%~dp0"

set "NODE=node"
where node >nul 2>&1
if errorlevel 1 (
  if exist "D:\Nodejs\node.exe" set "NODE=D:\Nodejs\node.exe"
)

echo.
echo   正在启动序屿手机版...
echo   手机与电脑连同一个 Wi-Fi，然后用手机浏览器打开下面显示的地址。
echo.
"%NODE%" serve.js 8090
pause
