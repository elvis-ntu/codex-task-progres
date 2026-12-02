[CmdletBinding()]
param([switch]$Reconnect, [switch]$AutoStart, [switch]$NoAutoStart)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows/live/Live.Common.ps1')

Invoke-LiveManagement {
    $task = Get-LiveTask
    if (-not $task -or -not [IO.File]::Exists($LiveConfig)) { throw 'Run Install-AutoStart.ps1 first.' }
    if ($AutoStart -and $NoAutoStart) { throw 'Choose either -AutoStart or -NoAutoStart.' }
    if ($AutoStart -or $NoAutoStart) {
        $trigger = New-ScheduledTaskTrigger -AtLogOn -User $LiveIdentity.Name
        $trigger.Enabled = [bool]$AutoStart
        Set-ScheduledTask -TaskName $task.TaskName -TaskPath $task.TaskPath -Trigger $trigger | Out-Null
        return
    }
    if ($Reconnect) { Stop-LiveTask }
    if ((Get-LiveTask).State -notin 'Running', 'Queued') {
        [IO.File]::Delete($LiveStatus)
        $task | Start-ScheduledTask
    }
    $trayTask = Get-LiveTask -Tray
    if ($trayTask -and $trayTask.State -notin 'Running', 'Queued') { $trayTask | Start-ScheduledTask }
}
