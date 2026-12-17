@echo off
REM Double-click this file to set up and start the whole app. Extra options are passed on, e.g. run.bat -Dev
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run.ps1" %*
pause
