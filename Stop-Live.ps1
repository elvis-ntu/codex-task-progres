$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows\Live-Core.ps1')
$task = Get-ScheduledTask -TaskName $script:LiveTask -ErrorAction SilentlyContinue
if ($task -and $task.State -eq 'Running') { Stop-ScheduledTask -TaskName $script:LiveTask }
Write-Host 'Stop requested. Only managed child processes are stopped.'
