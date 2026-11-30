@echo off
start "" /min powershell.exe -NoLogo -NoProfile -STA -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0Show-Progress.ps1" %*
