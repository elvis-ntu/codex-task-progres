$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Live.Common.ps1')

$mutex = New-LiveMutex Tray
$locked = $false
try {
    try { $locked = $mutex.WaitOne(0) }
    catch [System.Threading.AbandonedMutexException] { $locked = $true }
    if (-not $locked) { return }

    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $menu = New-Object System.Windows.Forms.ContextMenuStrip
    $auto = $menu.Items.Add('Start at sign-in')
    $reconnect = $menu.Items.Add('Reconnect relay and tunnel')
    $diagnose = $menu.Items.Add('Connection diagnostics')
    $stop = $menu.Items.Add('Stop relay and tunnel')
    $logs = $menu.Items.Add('Open logs')
    $close = $menu.Items.Add('Exit tray')

    function Invoke-TrayAction([scriptblock]$Action) {
        try { & $Action }
        catch {
            [void][System.Windows.Forms.MessageBox]::Show(
                'The operation failed. Check the watchdog log or run the matching PowerShell command.',
                'Task Progress Live'
            )
        }
    }

    $menu.Add_Opening({
        $task = Get-LiveTask
        $auto.Enabled = [bool]$task
        $auto.Checked = $task -and $task.State -ne 'Disabled' -and @($task.Triggers | Where-Object Enabled).Count -gt 0
    })
    $auto.Add_Click({
        Invoke-TrayAction {
            if ($auto.Checked) { & (Join-Path $LiveRoot 'Start-Live.ps1') -NoAutoStart }
            else { & (Join-Path $LiveRoot 'Start-Live.ps1') -AutoStart }
        }
    })
    $reconnect.Add_Click({ Invoke-TrayAction { & (Join-Path $LiveRoot 'Start-Live.ps1') -Reconnect } })
    $stop.Add_Click({ Invoke-TrayAction { & (Join-Path $LiveRoot 'Stop-Live.ps1') } })
    $diagnose.Add_Click({
        Invoke-TrayAction {
            $status = Get-LiveConnection
            $message = ($status | Format-List | Out-String).Trim()
            [void][System.Windows.Forms.MessageBox]::Show($message, 'Task Progress Live diagnostics')
        }
    })
    $logs.Add_Click({ Invoke-TrayAction { Invoke-Item -LiteralPath $LiveDirectory } })
    $close.Add_Click({ [System.Windows.Forms.Application]::ExitThread() })

    $icon = New-Object System.Windows.Forms.NotifyIcon
    try {
        $icon.Icon = [System.Drawing.SystemIcons]::Information
        $icon.Text = 'Task Progress Live'
        $icon.ContextMenuStrip = $menu
        $icon.Visible = $true
        [System.Windows.Forms.Application]::Run()
    } finally {
        $icon.Dispose()
        $menu.Dispose()
    }
} finally {
    if ($locked) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
