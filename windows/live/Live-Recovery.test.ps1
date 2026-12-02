$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Live.Recovery.ps1')

function Assert-Equal($Actual, $Expected, [string]$Message) {
    if ($Actual -ne $Expected) { throw "$Message (expected $Expected, got $Actual)" }
}

$now = [DateTime]::UtcNow
$relay = New-LiveRecovery
$tunnel = New-LiveRecovery
Assert-Equal (Test-LiveRestart $relay $false $now 15) $false 'Tolerate relay startup'
Assert-Equal (Test-LiveRestart $relay $false $now.AddSeconds(14) 15) $false 'Tolerate a brief relay outage'
Assert-Equal (Test-LiveRestart $relay $false $now.AddSeconds(15) 15) $true 'Restart a persistently unhealthy relay'
$now = $now.AddSeconds(15)
foreach ($expected in 2, 4, 8, 16, 32, 60, 60) {
    Assert-Equal (Set-LiveRetry $relay $now) $expected 'Back off after each failure'
    Assert-Equal $relay.RetryAt $now.AddSeconds($expected) 'Retry deadline matches the backoff'
    $now = $relay.RetryAt
}
Assert-Equal (Set-LiveRetry $tunnel $now) 2 'Relay failures do not penalize the tunnel'
Assert-Equal (Test-LiveRestart $relay $true $now 15) $false 'Healthy relay stays running'
Assert-Equal (Test-LiveRestart $relay $true $now.AddSeconds(60) 15) $false 'Sustained health resets the backoff'
Assert-Equal (Set-LiveRetry $relay $now.AddSeconds(61)) 2 'A fresh outage starts with the shortest delay'
Assert-Equal (Test-LiveRestart $tunnel $false $now 120) $false 'Tolerate slow tunnel readiness'
Assert-Equal (Test-LiveRestart $tunnel $false $now.AddSeconds(120) 120) $true 'Restart a persistently unready tunnel'
Write-Output 'Live recovery checks passed.'
