@echo off
title Desbloquear Conexion de Celular - Goloso Pig Data

:: Verificar si ya tiene permisos de Administrador; si no, solicitarlos automaticamente
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo Solicitando permisos de Administrador para desbloquear node.exe en el Firewall de Windows...
    powershell -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

echo ==============================================================
echo   Eliminando regla de bloqueo de node.exe en Windows Firewall
echo ==============================================================
netsh advfirewall firewall delete rule name="node.exe"

echo ==============================================================
echo   Habilitando acceso entrante para Node.js y Puerto 3000
echo ==============================================================
netsh advfirewall firewall add rule name="Goloso Pig Data - Node.exe" dir=in action=allow program="%LOCALAPPDATA%\Programs\nodejs\node.exe" enable=yes profile=any
netsh advfirewall firewall add rule name="Goloso Pig Data - Puerto 3000" dir=in action=allow protocol=TCP localport=3000 enable=yes profile=any

echo.
echo LISTO! Ya puedes entrar desde tu celular a: http://100.1.3.139:3000
pause
