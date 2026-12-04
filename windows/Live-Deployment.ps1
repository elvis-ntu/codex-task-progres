# Windows deployment policy. Kept separate from job objects for deterministic tests.
function Test-LiveSamePath([string]$Left, [string]$Right) {
    if ([string]::IsNullOrWhiteSpace($Left) -or [string]::IsNullOrWhiteSpace($Right)) { return $false }
    try {
        $a = [IO.Path]::GetFullPath($Left).TrimEnd([char[]]@('\','/'))
        $b = [IO.Path]::GetFullPath($Right).TrimEnd([char[]]@('\','/'))
        return [string]::Equals($a,$b,[StringComparison]::OrdinalIgnoreCase)
    } catch { return $false }
}
function Test-LiveActionMatches($Task, $Action) {
    if ($null -eq $Task -or @($Task.Actions).Count -ne 1) { return $false }
    $actual = @($Task.Actions)[0]
    return ((Test-LiveSamePath $actual.Execute $Action.Execute) -and
        (Test-LiveSamePath $actual.WorkingDirectory $Action.WorkingDirectory) -and
        ([string]$actual.Arguments -ieq [string]$Action.Arguments))
}
function Ensure-LiveScheduledAction {
    param($ExistingTask, $Action, [scriptblock]$RegisterNew, [string]$TaskName = 'CodexTaskProgressLive')
    if ($null -ne $ExistingTask -and $ExistingTask.State -eq 'Disabled') {
        throw 'Existing startup task is disabled. Enable it explicitly if startup is desired.'
    }
    if (Test-LiveActionMatches $ExistingTask $Action) { return 'unchanged' }
    # Only a path change/new installation writes the schedule. Do this before
    # stopping the old instance or replacing its launcher, settings or credentials.
    try {
        if ($null -eq $ExistingTask) { & $RegisterNew | Out-Null }
        else { Set-ScheduledTask -TaskName $TaskName -TaskPath '\' -Action $Action -ErrorAction Stop | Out-Null }
        $actual = Get-ScheduledTask -TaskName $TaskName -TaskPath '\' -ErrorAction Stop
        if (-not (Test-LiveActionMatches $actual $Action)) { throw 'Scheduled action read-back did not match.' }
    } catch {
        throw 'Could not register or update Task Progress startup. Use an elevated PowerShell under the SAME Windows account if permitted; otherwise contact your administrator. No installation files or credentials have been replaced.'
    }
    return 'updated'
}
# Root package.json is the single product-release authority.
function Get-LiveRootVersion([string]$Root) {
    if ([string]::IsNullOrWhiteSpace($Root)) { return $null }
    try {
        $package = Get-Content -LiteralPath (Join-Path $Root 'package.json') -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
        if ($package.version -is [string] -and $package.version -cmatch '^\d{1,5}\.\d{1,5}\.\d{1,5}$') {
            return $package.version
        }
    } catch {}
    return $null
}
# Browser package versions are independent read-back evidence, not proof of what Edge has loaded.
function Get-LiveWebPackageVersion([string]$Root, [switch]$Built) {
    if ([string]::IsNullOrWhiteSpace($Root)) { return $null }
    try {
        $relative = if ($Built) { 'dist\web-extension\manifest.json' } else { 'web-extension\manifest.json' }
        $manifest = Get-Content -LiteralPath (Join-Path $Root $relative) -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
        if ($manifest.version -is [string] -and $manifest.version -cmatch '^\d{1,5}\.\d{1,5}\.\d{1,5}(?:\.\d{1,5})?$') {
            return $manifest.version
        }
    } catch {}
    return $null
}
function Get-LiveDeploymentInfo($Root, $Settings, $Task, $Launcher) {
    $scheduledRoot = if ($null -ne $Task -and @($Task.Actions).Count -eq 1) { @($Task.Actions)[0].WorkingDirectory } else { $null }
    $configuredRoot = $Settings.Root
    $matches = $false
    if ($configuredRoot) {
        $expected = [pscustomobject]@{
            Execute = $Launcher
            WorkingDirectory = $configuredRoot
            Arguments = ('"' + (Join-Path $configuredRoot 'windows\Live-Supervisor.ps1') + '"')
        }
        $matches = Test-LiveActionMatches $Task $expected
    }
    [pscustomobject]@{
        CheckoutRoot = $Root
        ConfiguredRoot = $configuredRoot
        ScheduledRoot = $scheduledRoot
        CheckoutMatchesConfiguration = Test-LiveSamePath $Root $configuredRoot
        ScheduleMatchesConfiguration = $matches
        ExpectedRelayVersion = Get-LiveRootVersion $Root
    }
}
function Get-LiveRelayHealth {
    try {
        $body = Invoke-RestMethod 'http://127.0.0.1:8789/health' -TimeoutSec 2 -MaximumRedirection 0 -ErrorAction Stop
        if ($body.ok -ne $true -or $body.service -cne 'task-progress-live') { return $null }
        [pscustomobject]@{
            Version = if ($body.version -is [string] -and $body.version -cmatch '^\d{1,6}\.\d{1,6}\.\d{1,6}(?:-experimental)?$') { $body.version } else { $null }
            NativeSession = ($body.nativeSession -eq $true)
            NativeRecovery = if ($body.nativeRecovery -cin @('empty','ready','read-error','write-error','memory-only','disabled')) { $body.nativeRecovery } else { $null }
        }
    } catch { return $null }
}
function Test-LiveRelayVersion($Health, [string]$ExpectedVersion, [bool]$NativeSession) {
    return ($null -ne $Health -and -not [string]::IsNullOrWhiteSpace($ExpectedVersion) -and
        $Health.Version -ceq $ExpectedVersion -and $Health.NativeSession -eq $NativeSession)
}
function Wait-LiveRelayVersion([string]$ExpectedVersion, [bool]$NativeSession, [int]$TimeoutSeconds = 30) {
    $deadline = [DateTime]::UtcNow.AddSeconds($TimeoutSeconds)
    do {
        $health = Get-LiveRelayHealth
        if (Test-LiveRelayVersion $health $ExpectedVersion $NativeSession) { return $health }
        Start-Sleep -Milliseconds 500
    } while ([DateTime]::UtcNow -lt $deadline)
    throw ('Startup was requested, but the expected Relay version ' + $ExpectedVersion +
        ' and Native Session mode were not verified. Run Check-Connection.ps1; do not reinstall or enter keys.')
}
function Test-LivePortListening([int]$Port) {
    $client = New-Object Net.Sockets.TcpClient
    try { return ($client.ConnectAsync('127.0.0.1', $Port).Wait(300) -and $client.Connected) }
    catch { return $false }
    finally { $client.Dispose() }
}
function Stop-LiveManagedTask([string]$TaskName = 'CodexTaskProgressLive', [int]$TimeoutSeconds = 20) {
    $task = Get-ScheduledTask -TaskName $TaskName -TaskPath '\' -ErrorAction Stop
    if ($task.State -in @('Running','Queued')) {
        Stop-ScheduledTask -TaskName $TaskName -TaskPath '\' -ErrorAction Stop
    }
    $deadline = [DateTime]::UtcNow.AddSeconds($TimeoutSeconds)
    do {
        $task = Get-ScheduledTask -TaskName $TaskName -TaskPath '\' -ErrorAction Stop
        if ($task.State -notin @('Running','Queued') -and
            -not (Test-LivePortListening 8789) -and -not (Test-LivePortListening 8790)) { return }
        Start-Sleep -Milliseconds 500
    } while ([DateTime]::UtcNow -lt $deadline)
    throw 'Managed services did not stop, or another process still owns port 8789/8790. No unrelated process was terminated. Run Check-Connection.ps1.'
}


# Inspect only our own registration files. No DPAPI key, tunnel credential,
# reader identity or task data is opened. This is a configuration check,
# not a proof that Edge can launch the host or that ChatGPT is paired.
function Get-LiveNativeRegistrationInfo([string]$LiveDirectory, [string]$RegisteredManifest, [string]$ExtensionId) {
    $expectedManifest = Join-Path $LiveDirectory 'native-host.json'
    $expectedExe = Join-Path $LiveDirectory 'TaskProgressNative.exe'
    $originId = $null
    try {
        $origin = (Get-Content -LiteralPath (Join-Path $LiveDirectory 'native-origin.txt') -Raw -ErrorAction Stop).Trim()
        if ($origin -cmatch '^chrome-extension://([a-p]{32})/$') { $originId = $Matches[1] }
    } catch {}
    $pathMatches = Test-LiveSamePath $RegisteredManifest $expectedManifest
    $definitionMatches = $false
    if ($pathMatches -and $originId) {
        try {
            $definition = Get-Content -LiteralPath $expectedManifest -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
            $allowed = @($definition.allowed_origins)
            $definitionMatches = ($definition.name -ceq 'com.taskprogress.live' -and
                $definition.type -ceq 'stdio' -and
                (Test-LiveSamePath $definition.path $expectedExe) -and
                $allowed.Count -eq 1 -and $allowed[0] -ceq ('chrome-extension://' + $originId + '/'))
        } catch {}
    }
    $exists = Test-Path -LiteralPath $expectedExe -PathType Leaf
    [pscustomobject]@{
        NativeOriginId = $originId
        EdgeCurrentUserManifestPathMatches = $pathMatches
        EdgeNativeHostDefinitionMatches = $definitionMatches
        NativeHostExecutableExists = $exists
        EdgeCurrentUserRegistrationMatches = ($pathMatches -and $definitionMatches -and $exists)
        RequestedExtensionIdMatches = if ($ExtensionId) { $originId -ceq $ExtensionId } else { $null }
    }
}

function Get-LiveEdgeRegistrationInfo([string]$LiveDirectory, [string]$ExtensionId) {
    $registered = $null
    try {
        $registered = (Get-Item -LiteralPath 'HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\com.taskprogress.live' -ErrorAction Stop).GetValue('')
    } catch {}
    Get-LiveNativeRegistrationInfo $LiveDirectory $registered $ExtensionId
}
