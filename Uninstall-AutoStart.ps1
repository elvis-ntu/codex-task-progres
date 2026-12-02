[CmdletBinding(SupportsShouldProcess)]
param()

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows/live/Live.Common.ps1')

if ($PSCmdlet.ShouldProcess('Task Progress Live for the current user', 'Remove scheduled tasks and stored credentials')) {
    Invoke-LiveManagement {
        Stop-LiveTask
        Stop-LiveTask -Tray
        foreach ($task in @((Get-LiveTask), (Get-LiveTask -Tray))) {
            if ($task) { Unregister-ScheduledTask -TaskName $task.TaskName -TaskPath $task.TaskPath -Confirm:$false }
        }
        if ([IO.Directory]::Exists($LiveDirectory)) {
            foreach ($file in $LiveConfig, $LiveStatus, $LiveTunnelHealth) {
                [IO.File]::Delete($file)
            }
            # Recover interrupted atomic writes without touching other files.
            Get-ChildItem -LiteralPath $LiveDirectory -File |
                Where-Object Name -Match '^(config|status)\.json\.[a-f0-9]{32}\.tmp$' |
                Remove-Item -Force
        }
    }
}
