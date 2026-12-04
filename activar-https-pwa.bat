@echo off
title GOLOSO PIG DATA - TUNEL HTTPS SEGURO PARA PWA
color 0C
echo ========================================================
echo   GOLOSO PIG DATA ERP - SERVICIO HTTPS PARA INSTALACION PWA
echo ========================================================
echo.
echo Generando conexion HTTPS segura oficial (Cloudflare)...
echo Espera unos segundos mientras se crea la URL con candado verde...
echo.
echo Al aparecer la URL que termina en '.trycloudflare.com':
echo Copia ese enlace y abrelo en el Chrome de tu celular.
echo El boton 'Instalar aplicacion' se habilitara de inmediato!
echo.
echo Presiona Ctrl+C cuando desees detener el tunel.
echo ========================================================
echo.

if not exist cloudflared.exe (
  echo Descargando componente seguro cloudflared...
  curl.exe -L -o cloudflared.exe https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
)

cloudflared.exe tunnel --url http://localhost:3000
pause