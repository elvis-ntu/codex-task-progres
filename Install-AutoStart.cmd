@echo off
powershell.exe -NoProfile -File "%~dp0Install-AutoStart.ps1" %*
set "RESULT=%ERRORLEVEL%"
pause
exit /b %RESULT%
