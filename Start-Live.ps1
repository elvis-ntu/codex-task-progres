$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows\Live-Core.ps1')
$task = Get-ScheduledTask -TaskName $script:LiveTask
if ($task.State -eq 'Disabled') {
    throw 'Startup task is disabled. Enable it in Task Scheduler before starting.'
}
Start-ScheduledTask -TaskName $script:LiveTask
Write-Host 'Start requested; inspect the tray for status.'
