$script:LiveRoot = (Get-Item -LiteralPath (Join-Path $PSScriptRoot '../..')).FullName
$script:LiveDirectory = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'CodexTaskProgressLive'
$script:LiveConfig = Join-Path $LiveDirectory 'config.json'
$script:LiveStatus = Join-Path $LiveDirectory 'status.json'
$script:LiveTunnelHealth = Join-Path $LiveDirectory 'tunnel-health.url'
$script:LiveLog = Join-Path $LiveDirectory 'watchdog.log'
$script:LiveIdentity = [System.Security.Principal.WindowsIdentity]::GetCurrent()
$script:LiveTaskName = 'Codex Task Progress Live ' + $LiveIdentity.User.Value
$script:LiveScripts = $PSScriptRoot
$script:LiveShell = Join-Path $PSHOME 'powershell.exe'

function Get-LiveTask([switch]$Tray) {
    $name = $LiveTaskName
    if ($Tray) { $name += ' Tray' }
    Get-ScheduledTask -TaskPath '\' -TaskName $name -ErrorAction SilentlyContinue
}

function New-LiveMutex([string]$Purpose) {
    New-Object System.Threading.Mutex($false, ('Global\CodexTaskProgressLive.' + $Purpose + '.' + $LiveIdentity.User.Value))
}

function Invoke-LiveManagement([scriptblock]$Action) {
    $mutex = New-LiveMutex Management
    $locked = $false
    try {
        try { $locked = $mutex.WaitOne(30000) }
        catch [System.Threading.AbandonedMutexException] { $locked = $true }
        if (-not $locked) { throw 'Another Task Progress Live management operation is running.' }
        & $Action
    } finally {
        if ($locked) { $mutex.ReleaseMutex() }
        $mutex.Dispose()
    }
}

function Read-LiveJson([string]$Path) {
    if ([IO.File]::Exists($Path)) {
        $stream = [IO.File]::Open($Path, 'Open', 'Read', ([IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete))
        $reader = New-Object IO.StreamReader($stream)
        try { $reader.ReadToEnd() | ConvertFrom-Json }
        finally { $reader.Dispose() }
    }
}

function Write-LiveJson([string]$Path, $Value) {
    $temp = $Path + '.' + [guid]::NewGuid().ToString('N') + '.tmp'
    try {
        [IO.File]::WriteAllText($temp, ($Value | ConvertTo-Json -Depth 4 -Compress))
        if ([IO.File]::Exists($Path)) { [IO.File]::Replace($temp, $Path, [System.Management.Automation.Language.NullString]::Value) }
        else { [IO.File]::Move($temp, $Path) }
    } finally {
        [IO.File]::Delete($temp)
    }
}

function Register-LiveTask([switch]$Tray) {
    $name = $LiveTaskName
    $file = 'Watch-Live.ps1'
    if ($Tray) {
        $name += ' Tray'
        $file = 'Show-LiveTray.ps1'
    }
    $action = New-ScheduledTaskAction -Execute $LiveShell -WorkingDirectory $LiveRoot -Argument (
        '-NoProfile -STA -ExecutionPolicy Bypass -WindowStyle Hidden -File "{0}"' -f (Join-Path $LiveScripts $file)
    )
    $principal = New-ScheduledTaskPrincipal -UserId $LiveIdentity.User.Value -LogonType Interactive -RunLevel Limited
    $settings = @{
        MultipleInstances = 'IgnoreNew'
        ExecutionTimeLimit = [TimeSpan]::Zero
        AllowStartIfOnBatteries = $true
        DontStopIfGoingOnBatteries = $true
        RestartCount = 3
        RestartInterval = [TimeSpan]::FromMinutes(1)
    }
    $registration = @{
        TaskPath = '\'
        TaskName = $name
        Action = $action
        Principal = $principal
    }
    if (-not $Tray) {
        $registration.Trigger = New-ScheduledTaskTrigger -AtLogOn -User $LiveIdentity.Name
    }
    $registration.Settings = New-ScheduledTaskSettingsSet @settings
    Register-ScheduledTask @registration | Out-Null
}

function Stop-LiveTask([switch]$Tray) {
    $task = Get-LiveTask -Tray:$Tray
    if (-not $task -or $task.State -notin 'Running', 'Queued') { return }
    $task | Stop-ScheduledTask
    $deadline = [DateTime]::UtcNow.AddSeconds(10)
    do {
        Start-Sleep -Milliseconds 200
        $task = Get-LiveTask -Tray:$Tray
    } while ($task.State -in 'Running', 'Queued' -and [DateTime]::UtcNow -lt $deadline)
    if ($task.State -in 'Running', 'Queued') { throw 'The scheduled task did not stop. Retry after it has stopped.' }
}

function Get-LiveConnection {
    $task = Get-LiveTask
    $status = $null
    try { $status = Read-LiveJson $LiveStatus }
    catch [IO.FileNotFoundException] { } # Stop may delete the snapshot during a read.
    $relay = 'Stopped'
    $tunnel = 'Stopped'
    $poll = 'Unverified'
    $autoStart = $false
    $watchdog = 'Not installed'
    if ($task) {
        $watchdog = [string]$task.State
        $autoStart = $task.State -ne 'Disabled' -and @($task.Triggers | Where-Object Enabled).Count -gt 0
        if ($task.State -in 'Running', 'Queued') {
            $relay = 'Starting or status unavailable'
            $tunnel = $relay
            if ($status -and [DateTime]::FromFileTimeUtc($status.Observed) -gt [DateTime]::UtcNow.AddSeconds(-30)) {
                $relay = $status.Relay
                $tunnel = $status.Tunnel
                $poll = $status.Poll
            }
        }
    }
    [pscustomobject]@{
        AutoStart = $autoStart
        Watchdog = $watchdog
        Relay = $relay
        Tunnel = $tunnel
        TunnelPoll = $poll
        ChatGPTSession = 'Unverified. Run a tool in the intended ChatGPT conversation.'
    }
}
