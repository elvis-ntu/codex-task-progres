$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Live.Common.ps1')
. (Join-Path $PSScriptRoot 'Live.Recovery.ps1')
. (Join-Path $PSScriptRoot 'Live.Worker.ps1')

$mutex = New-LiveMutex Watchdog
$locked = $false
$children = @{ Relay = $null; Tunnel = $null }
$recovery = @{ Relay = New-LiveRecovery; Tunnel = New-LiveRecovery }
$exitCode = 0
try {
    try { $locked = $mutex.WaitOne(0) }
    catch [System.Threading.AbandonedMutexException] { $locked = $true }
    if (-not $locked) { return }

    [IO.File]::Delete($LiveStatus)
    $config = Read-LiveJson $LiveConfig
    if (-not $config -or $config.Root -ne $LiveRoot) { throw 'Missing or misplaced installation.' }
    Add-Type -Path (Join-Path $PSScriptRoot 'Live.Job.cs')
    [LiveJob]::OwnWatchdog()

    # A tray error must not take down the relay/tunnel.
    try { (Get-LiveTask -Tray) | Start-ScheduledTask }
    catch { Write-LiveLog 'Could not start the tray task.' }
    Write-LiveLog 'Watchdog started.'
    $relayOrigin = 'http://127.0.0.1:' + $config.RelayPort
    $previousState = ''
    while ($true) {
        $relayState = 'Waiting for restart'
        $tunnelState = 'Waiting for relay'
        $poll = 'Unverified'

        foreach ($component in 'Relay', 'Tunnel') {
            $now = [DateTime]::UtcNow
            $child = $children[$component]
            $retry = $recovery[$component]
            if ($child -and $child.HasExited) {
                $exit = $child.ExitCode
                Stop-LiveChild $child
                $delay = Set-LiveRetry $retry $now
                $children[$component] = $child = $null
                Write-LiveLog "$component exited ($exit). Retry in $delay seconds."
            }
            if (-not $child -and $now -ge $retry.RetryAt -and ($component -eq 'Relay' -or $relayState -eq 'Healthy')) {
                try {
                    $children[$component] = $child = Start-LiveChild $component
                } catch {
                    $delay = Set-LiveRetry $retry $now
                    Write-LiveLog "$component launch failed. Retry in $delay seconds."
                }
                if ($child) { Write-LiveLog "$component started." }
            }
            if (-not $child) {
                if ($component -eq 'Tunnel' -and $relayState -eq 'Healthy') { $tunnelState = 'Waiting for restart' }
                continue
            }

            if ($component -eq 'Relay') {
                $probe = Get-LiveHttp "$relayOrigin/healthz" -Json
                $healthy = $probe.service -ceq 'task-progress-live' -and $probe.pid -eq $child.Id
                $grace = 15
                $relayState = 'Starting or unhealthy'
                if ($healthy) { $relayState = 'Healthy' }
            } else {
                $tunnelOrigin = $null
                if ([IO.File]::Exists($LiveTunnelHealth)) {
                    try { $tunnelOrigin = [IO.File]::ReadAllText($LiveTunnelHealth).Trim() }
                    catch [IO.FileNotFoundException] { } # The client may have just exited.
                }
                $alive = $tunnelOrigin -match '^http://127\.0\.0\.1:[1-9][0-9]{0,4}$' -and
                    (Get-LiveHttp "$tunnelOrigin/healthz")
                $ready = $alive -and (Get-LiveHttp "$tunnelOrigin/readyz")
                $tunnelState = 'Starting or unhealthy'
                if ($alive) {
                    $tunnelState = 'Alive, not ready'
                    if ($ready) { $tunnelState = 'Ready' }
                    $poll = Get-LiveTunnelPoll $tunnelOrigin
                }
                # The Tunnel Client retries control-plane polling itself. A
                # local startup/readiness failure can need a process restart.
                $healthy = $alive -and ($ready -or $relayState -ne 'Healthy')
                $grace = 20
                if ($alive) { $grace = 120 }
            }
            if (Test-LiveRestart $retry $healthy $now $grace) {
                Stop-LiveChild $child
                $children[$component] = $null
                $delay = Set-LiveRetry $retry ([DateTime]::UtcNow)
                Write-LiveLog "$component health check failed. Retry in $delay seconds."
                if ($component -eq 'Relay') { $relayState = 'Waiting for restart' }
                else {
                    $tunnelState = 'Waiting for restart'
                    $poll = 'Unverified'
                }
            }
        }
        $state = "Relay=$relayState. Tunnel=$tunnelState. Poll=$poll."
        if ($state -ne $previousState) { Write-LiveLog $state }
        $previousState = $state
        Write-LiveJson $LiveStatus @{
            Observed = [DateTime]::UtcNow.ToFileTimeUtc()
            Relay = $relayState
            Tunnel = $tunnelState
            Poll = $poll
        }
        Start-Sleep -Seconds 3
    }
} catch {
    $exitCode = 1
    # Exception messages can include process startup arguments or config.
    Write-LiveLog ('Watchdog failed (' + $_.Exception.GetType().Name + '). Check the installation and Task Scheduler.')
} finally {
    try {
        if ($locked) {
            foreach ($component in 'Tunnel', 'Relay') {
                if ($children[$component]) { Stop-LiveChild $children[$component] }
            }
            [IO.File]::Delete($LiveStatus)
            [IO.File]::Delete($LiveTunnelHealth)
        }
    } finally {
        if ($locked) { $mutex.ReleaseMutex() }
        $mutex.Dispose()
    }
}
exit $exitCode
