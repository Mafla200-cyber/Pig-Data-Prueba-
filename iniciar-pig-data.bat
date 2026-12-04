@echo off
title Servidor Pig Data
cd /d "%~dp0"
set "PATH=%PATH%;%LOCALAPPDATA%\Programs\nodejs"
echo ==========================================
echo   Iniciando Servidor Pig Data (Puerto 3000)
echo ==========================================
"%LOCALAPPDATA%\Programs\nodejs\npm.cmd" run dev
pause
