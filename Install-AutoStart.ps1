# Install as the current Windows user. Keep this checkout in a permanent directory.
param([string]$TunnelPath, [string]$TunnelId, [switch]$Reconfigure)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows\Live-Core.ps1')
if (-not (Test-Path (Join-Path $PSScriptRoot 'node_modules\@modelcontextprotocol\sdk'))) {
    Push-Location $PSScriptRoot
    try {
        & npm.cmd ci
        if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
    } finally { Pop-Location }
}
$node = (Get-Command node.exe -CommandType Application -ErrorAction Stop).Source
$version = [version]((& $node -v).TrimStart('v'))
if ($version -lt [version]'20.12') { throw 'Node.js 20.12 or newer required.' }
$existing = $null
if (Test-Path (Join-Path $script:LiveHome 'settings.json')) { $existing = Get-LiveSettings }
if (-not $TunnelPath -and $null -ne $existing) { $TunnelPath = $existing.Tunnel }
if (-not $TunnelPath) {
    $found = Get-Command tunnel-client.exe -CommandType Application -ErrorAction SilentlyContinue
    if ($found) { $TunnelPath = $found.Source }
    else {
        $candidate = Join-Path $HOME 'tools\tunnel-client\v0.0.21\tunnel-client.exe'
        if (Test-Path -LiteralPath $candidate) { $TunnelPath = $candidate }
        else { $TunnelPath = Read-Host 'Full path to tunnel-client.exe' }
    }
}
$TunnelPath = (Resolve-Path -LiteralPath $TunnelPath -ErrorAction Stop).Path
if (-not (Test-Path -LiteralPath $TunnelPath -PathType Leaf)) { throw 'Tunnel executable not found.' }
if (-not $TunnelId -and $null -ne $existing) { $TunnelId = $existing.TunnelId }
if (-not $TunnelId) { $TunnelId = Read-Host 'Existing tunnel ID' }
if ([string]::IsNullOrWhiteSpace($TunnelId)) { throw 'Tunnel ID required.' }
$secretPath = Join-Path $script:LiveHome 'runtime.dpapi'
$encrypted = $null
if ($Reconfigure -or -not (Test-Path -LiteralPath $secretPath)) {
    $key = Read-Host 'Runtime API key (input hidden)' -AsSecureString
    try {
        if ($key.Length -eq 0) { throw 'Runtime API key required.' }
        $encrypted = ConvertFrom-SecureString $key
    } finally { $key.Dispose() }
}
New-Item -ItemType Directory -Path $script:LiveHome -Force | Out-Null
# Build first; do not interrupt an existing installation if compilation fails.
$launcher = Join-Path $script:LiveHome 'TaskProgressLive.exe'
$stagedLauncher = Join-Path $script:LiveHome ('TaskProgressLive-' + [Guid]::NewGuid().ToString('N') + '.exe')
New-LiveLauncher $stagedLauncher
# Prepare and verify the schedule BEFORE changing the existing installation.
# Routine updates at the same path do not need to write the task at all.
try {
    $task = Get-ScheduledTask -TaskName $script:LiveTask -TaskPath '\' -ErrorAction SilentlyContinue
    $action = New-LiveScheduledAction -Root $PSScriptRoot -Launcher $launcher
    $user = [Security.Principal.WindowsIdentity]::GetCurrent().Name
    $trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
    $principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
    $taskSettings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
    $scheduleResult = Ensure-LiveScheduledAction -ExistingTask $task -Action $action -TaskName $script:LiveTask -RegisterNew {
        Register-ScheduledTask -TaskName $script:LiveTask -TaskPath '\' -Action $action -Trigger $trigger -Principal $principal -Settings $taskSettings -ErrorAction Stop | Out-Null
    }
    Write-Host "Startup schedule: $scheduleResult"
    Stop-LiveManagedTask -TaskName $script:LiveTask
    # Task Scheduler may report stopped before the launcher releases its file.
    $deadline = [DateTime]::UtcNow.AddSeconds(10)
    do {
        try { Move-Item -LiteralPath $stagedLauncher -Destination $launcher -Force -ErrorAction Stop; break }
        catch {
            if ([DateTime]::UtcNow -ge $deadline) { throw }
            Start-Sleep -Milliseconds 250
        }
    } while ($true)
    if ($null -ne $encrypted) { Set-Content -LiteralPath $secretPath -Value $encrypted -Encoding ASCII -ErrorAction Stop }
    [pscustomobject]@{ Root=$PSScriptRoot; Node=$node; Tunnel=$TunnelPath; TunnelId=$TunnelId; NativeSession=($null -ne $existing -and $existing.NativeSession -eq $true) } |
        ConvertTo-Json | Set-Content -LiteralPath (Join-Path $script:LiveHome 'settings.json') -Encoding UTF8 -ErrorAction Stop
    & (Join-Path $PSScriptRoot 'Start-Live.ps1')
    Write-Host 'Installation complete: scheduled action and local Relay version verified. Check tunnel and ChatGPT separately.'
} finally {
    if (Test-Path -LiteralPath $stagedLauncher) { Remove-Item -LiteralPath $stagedLauncher -Force }
}
