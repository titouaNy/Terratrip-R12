@echo off
cd /d "%~dp0"
echo Lancement de Copilote R12...
node serveur.mjs
if errorlevel 1 pause
