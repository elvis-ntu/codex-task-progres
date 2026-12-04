# Single interactive supervisor; scheduled at login. Child processes are job-owned.
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Live-Core.ps1')
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$mutex = New-Object Threading.Mutex($false, 'Local\CodexTaskProgressLive')
$owns = $false
try { $owns = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $owns = $true }
if (-not $owns) { $mutex.Dispose(); exit 0 }
$script:children = @{ Relay = $null; Tunnel = $null }
$script:failures = @{ Relay = 0; Tunnel = 0 }
$script:retryAt = @{ Relay = [DateTime]::MinValue; Tunnel = [DateTime]::MinValue }
$script:startedAt = @{}
$script:badChecks = @{ Relay = 0; Tunnel = 0 }
$script:settings = $null
$script:exitCode = 0
$tray = $null
$timer = $null
$menu = $null
$readyIcon = $null
$waitingIcon = $null
function Remove-OwnedChild([string]$Kind) {
    $child = $script:children[$Kind]
    if ($null -ne $child) {
        Stop-LiveChild $child
        [void]$child.Process.WaitForExit(2000)
        $child.Process.Dispose()
        $script:children[$Kind] = $null
    }
}
function Set-Retry([string]$Kind) {
    Remove-OwnedChild $Kind
    $script:failures[$Kind]++
    $script:badChecks[$Kind] = 0
    $delay = Get-LiveRetryDelay $script:failures[$Kind]
    $script:retryAt[$Kind] = [DateTime]::UtcNow.AddSeconds($delay)
    Write-LiveLog "$Kind stopped or unhealthy; retry in $delay seconds."
}
function Update-Child([string]$Kind, [bool]$AllowStart, [bool]$Healthy) {
    $now = [DateTime]::UtcNow
    $child = $script:children[$Kind]
    if ($null -ne $child) {
        if ($child.Process.HasExited) { Set-Retry $Kind; return }
        if (($now - $script:startedAt[$Kind]).TotalSeconds -gt 30) {
            if ($Healthy) {
                $script:badChecks[$Kind] = 0
                $script:failures[$Kind] = 0
            } else {
                $script:badChecks[$Kind]++
                if ($script:badChecks[$Kind] -ge 3) { Set-Retry $Kind }
            }
        }
        return
    }
    if (-not $AllowStart -or $now -lt $script:retryAt[$Kind]) { return }
    if ($Healthy) {
        # Another process already responds on the expected endpoint. Do not kill it.
        $script:retryAt[$Kind] = $now.AddSeconds(30)
        return
    }
    try {
        if ($Kind -eq 'Tunnel') {
            $key = Get-LiveKey
            try { $info = New-LiveStartInfo -Kind $Kind -Settings $script:settings -ApiKey $key }
            finally { $key = $null }
        } else {
            $nativeKey = $null
            if ($script:settings.NativeSession -eq $true) { $nativeKey = Get-LiveNativeKey }
            try { $info = New-LiveStartInfo -Kind $Kind -Settings $script:settings -NativeKey $nativeKey }
            finally { $nativeKey = $null }
        }
        try { $script:children[$Kind] = Start-LiveChild $info }
        finally {
            $info.EnvironmentVariables.Remove('CONTROL_PLANE_API_KEY')
            $info.EnvironmentVariables.Remove('CTP_NATIVE_INSTALL_KEY')
        }
        $script:startedAt[$Kind] = $now
        Write-LiveLog "$Kind started."
    } catch { Set-Retry $Kind }
}
try {
    $script:settings = Get-LiveSettings
    # Capture the actual product version of this supervisor at startup.
    $packageVersion = Get-LiveRootVersion (Split-Path $PSScriptRoot -Parent)
    $packageLabel = if ($packageVersion) { 'v' + $packageVersion } else { 'unknown' }
    $tray = New-Object Windows.Forms.NotifyIcon
    # Keep both custom icons alive until the notification icon is disposed.
    $readyIcon = New-Object Drawing.Icon (Join-Path $PSScriptRoot 'progress-ready.ico')
    $waitingIcon = New-Object Drawing.Icon (Join-Path $PSScriptRoot 'progress-waiting.ico')
    $tray.Icon = $waitingIcon
    $tray.Text = "myGPT Task Progress Bar $packageLabel"
    $tray.Visible = $true
    $menu = New-Object Windows.Forms.ContextMenuStrip
    $packageItem = $menu.Items.Add("myGPT Task Progress Bar $packageLabel")
    $packageItem.Enabled = $false
    $relayVersionItem = $menu.Items.Add('Relay version: unknown')
    $relayVersionItem.Enabled = $false
    # Probe the actual running Relay on menu opening, not on every timer tick.
    $menu.Add_Opening({
        $health = Get-LiveRelayHealth
        $relayLabel = if ($health.Version) { $health.Version } else { 'unknown' }
        # A healthy matching component needs no separate version number.
        $relayVersionItem.Text = if ($health.Version -and $health.Version -ceq $packageVersion) { 'Relay: version aligned' } else { "Relay: version mismatch or unknown ($relayLabel)" }
    })
    $statusItem = $menu.Items.Add('Starting...')
    $statusItem.Enabled = $false
    $sessionItem = $menu.Items.Add('ChatGPT MCP session: not verified')
    $sessionItem.Enabled = $false
    $reconnect = $menu.Items.Add('Restart managed services')
    $reconnect.Add_Click({
        Remove-OwnedChild 'Tunnel'
        Remove-OwnedChild 'Relay'
        foreach ($kind in @('Relay','Tunnel')) {
            $script:retryAt[$kind] = [DateTime]::MinValue
            $script:failures[$kind] = 0
            $script:badChecks[$kind] = 0
        }
        Write-LiveLog 'Manual reconnect requested.'
    })
    $diagnose = $menu.Items.Add('Connection diagnostics')
    $diagnose.Add_Click({
        $details = Get-LiveStatus | Format-List | Out-String
        [void][Windows.Forms.MessageBox]::Show($details, 'myGPT Task Progress Bar diagnostics')
    })
    $logs = $menu.Items.Add('Open log folder')
    $logs.Add_Click({ Start-Process explorer.exe -ArgumentList ('"' + $script:LiveHome + '"') })
    $auto = $menu.Items.Add('Start at Windows login')
    $task = Get-ScheduledTask -TaskName $script:LiveTask -ErrorAction SilentlyContinue
    $auto.Checked = ($null -ne $task -and $task.State -ne 'Disabled')
    $auto.Add_Click({
        try {
            if ($auto.Checked) { Disable-ScheduledTask -TaskName $script:LiveTask | Out-Null }
            else { Enable-ScheduledTask -TaskName $script:LiveTask | Out-Null }
            $auto.Checked = -not $auto.Checked
        } catch { [void][Windows.Forms.MessageBox]::Show('Could not change startup setting.') }
    })
    $stop = $menu.Items.Add('Stop and exit until next login or manual start')
    $stop.Add_Click({ [Windows.Forms.Application]::ExitThread() })
    $tray.ContextMenuStrip = $menu
    $tray.Add_DoubleClick({ $diagnose.PerformClick() })
    $timer = New-Object Windows.Forms.Timer
    $timer.Interval = 5000
    $timer.Add_Tick({
        try {
            $relayOk = Test-LiveHttp 'http://127.0.0.1:8789/progress-state' 401
            $tunnelOk = Test-LiveHttp 'http://127.0.0.1:8790/healthz' 200
            $tunnelReady = Test-LiveHttp 'http://127.0.0.1:8790/readyz' 200
            Update-Child Relay $true $relayOk
            Update-Child Tunnel $relayOk $tunnelOk
            $statusItem.Text = "Relay: $relayOk | Tunnel live: $tunnelOk | ready: $tunnelReady"
            # Keep the startup package label visible on hover; health is in the menu.
            if ($relayOk -and $tunnelOk -and $tunnelReady) { $tray.Icon = $readyIcon }
            else { $tray.Icon = $waitingIcon }
        } catch {
            # Fail the supervisor so Task Scheduler can retry; do not hide persistent faults.
            $script:exitCode = 1
            [Windows.Forms.Application]::ExitThread()
        }
    })
    Write-LiveLog 'Supervisor started.'
    $timer.Start()
    [Windows.Forms.Application]::Run()
} catch {
    $script:exitCode = 1
    try { Write-LiveLog 'Supervisor failed; check configuration.' } catch {}
} finally {
    if ($null -ne $timer) { $timer.Stop(); $timer.Dispose() }
    Remove-OwnedChild 'Tunnel'
    Remove-OwnedChild 'Relay'
    if ($null -ne $tray) { $tray.Visible = $false; $tray.Dispose() }
    if ($null -ne $menu) { $menu.Dispose() }
    if ($null -ne $readyIcon) { $readyIcon.Dispose() }
    if ($null -ne $waitingIcon) { $waitingIcon.Dispose() }
    try { Write-LiveLog 'Supervisor stopped.' } catch {}
    $mutex.ReleaseMutex()
    $mutex.Dispose()
}
exit $script:exitCode
