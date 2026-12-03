# One-time local opt-in. The extension ID is public, never an installation key.
param([string]$ExtensionId)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows\Live-Core.ps1')
$settings = Get-LiveSettings
$task = Get-ScheduledTask -TaskName $script:LiveTask -ErrorAction Stop
if ($task.State -eq 'Disabled') { throw 'Enable the existing Task Progress startup task first.' }
if (([IO.Path]::GetFullPath($settings.Root).TrimEnd('\')) -ine ([IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\'))) {
    throw 'The installed service uses a different checkout. Run from the installed Task Progress folder.'
}
if (-not $ExtensionId) { $ExtensionId = Read-Host 'Paste the Task Progress extension ID from edge://extensions (not a key)' }
$ExtensionId = $ExtensionId.Trim()
if ($ExtensionId -cnotmatch '^[a-p]{32}$') { throw 'Invalid browser extension ID. Use the 32-letter extension ID.' }
$origin = 'chrome-extension://' + $ExtensionId + '/'
Add-Type -AssemblyName System.Security
$keyPath = Join-Path $script:LiveHome 'native.dpapi'
if (-not (Test-Path -LiteralPath $keyPath)) {
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $rng.GetBytes($bytes)
        $cipher = [Security.Cryptography.ProtectedData]::Protect($bytes, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
        [IO.File]::WriteAllText($keyPath, [Convert]::ToBase64String($cipher), [Text.Encoding]::ASCII)
    } finally { [Array]::Clear($bytes, 0, $bytes.Length); $rng.Dispose() }
}
# Verify that this Windows user can decrypt the persisted key without displaying it.
$probe = Get-LiveNativeKey
$probe = $null
$compiler = Join-Path ([Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory()) 'csc.exe'
$exe = Join-Path $script:LiveHome 'TaskProgressNative.exe'
$staged = Join-Path $script:LiveHome ('Native-' + [Guid]::NewGuid().ToString('N') + '.exe')
$source = Join-Path $PSScriptRoot 'windows\Native-Bootstrap.cs'
try {
    & $compiler /nologo /target:exe /optimize+ /reference:System.Security.dll /reference:System.Web.Extensions.dll ("/out:" + $staged) $source
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $staged)) { throw 'Native Messaging host compilation failed.' }
    Move-Item -LiteralPath $staged -Destination $exe -Force
} finally {
    if (Test-Path -LiteralPath $staged) { Remove-Item -LiteralPath $staged -Force }
}
$manifest = Join-Path $script:LiveHome 'native-host.json'
$utf8 = New-Object Text.UTF8Encoding($false)
[IO.File]::WriteAllText((Join-Path $script:LiveHome 'native-origin.txt'), $origin, $utf8)
$definition = [ordered]@{ name='com.taskprogress.live'; description='Task Progress local bootstrap'; path=$exe; type='stdio'; allowed_origins=@($origin) }
[IO.File]::WriteAllText($manifest, ($definition | ConvertTo-Json -Depth 4), $utf8)
foreach ($registryPath in @('HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\com.taskprogress.live','HKCU:\Software\Google\Chrome\NativeMessagingHosts\com.taskprogress.live')) {
    New-Item -Path $registryPath -Force | Out-Null
    Set-Item -LiteralPath $registryPath -Value $manifest
}
# Verify the current-user Edge registration before claiming local setup success.
$registration = Get-LiveEdgeRegistrationInfo $script:LiveHome $ExtensionId
if (-not $registration.EdgeCurrentUserRegistrationMatches -or -not $registration.RequestedExtensionIdMatches) {
    throw 'Edge Native Messaging registration did not match on read-back. Run Check-Connection.ps1 with the active extension ID.'
}
$settings | Add-Member -NotePropertyName NativeSession -NotePropertyValue $true -Force
$settings | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $script:LiveHome 'settings.json') -Encoding UTF8
# Restart only the app's own scheduled task; never kill an unrelated port owner.
if ($task.State -eq 'Running') { Stop-ScheduledTask -TaskName $script:LiveTask }
$deadline = [DateTime]::UtcNow.AddSeconds(12)
do {
    Start-Sleep -Milliseconds 500
    $state = (Get-ScheduledTask -TaskName $script:LiveTask).State
    $relayStillRunning = Test-LiveHttp 'http://127.0.0.1:8789/progress-state' 401
} while (($state -eq 'Running' -or $relayStillRunning) -and [DateTime]::UtcNow -lt $deadline)
if ($state -eq 'Running' -or $relayStillRunning) { throw 'The previous service did not stop or another relay owns port 8789. No unrelated process was stopped.' }
Start-ScheduledTask -TaskName $script:LiveTask
$deadline = [DateTime]::UtcNow.AddSeconds(35)
do {
    $health = $null
    try { $health = Invoke-RestMethod 'http://127.0.0.1:8789/health' -TimeoutSec 2 } catch {}
    if ($health.nativeSession -eq $true) {
        Write-Host 'Local Native Session enabled. Open Task Progress on a ChatGPT tab and click Balanced or Detailed. Grant browser permission only if requested; no Save button.'
        Write-Host 'Verify actual task rows in ChatGPT. Local Relay health does not prove browser pairing.'
        $health | Format-List
        exit 0
    }
    Start-Sleep -Seconds 1
} while ([DateTime]::UtcNow -lt $deadline)
throw 'Native Session is configured but the running relay did not confirm activation. Check the Task Progress tray diagnostics.'
