$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows\Live-Core.ps1')
$deployment = Assert-LiveDeployment $PSScriptRoot
if ($deployment.Task.State -notin @('Running','Queued')) {
    Start-ScheduledTask -TaskName $script:LiveTask -TaskPath '\' -ErrorAction Stop
}
$health = Wait-LiveRelayVersion $deployment.Version ($deployment.Settings.NativeSession -eq $true)
Write-Host "Relay verified: $($health.Version); Native Session: $($health.NativeSession); recovery: $($health.NativeRecovery)"
Write-Host 'Check tunnel and ChatGPT separately; local health is not a browser handshake.'
