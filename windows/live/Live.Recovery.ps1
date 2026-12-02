function New-LiveRecovery {
    @{
        Failures = 0
        UnhealthySince = $null
        HealthySince = $null
        RetryAt = [DateTime]::MinValue
    }
}

function Set-LiveRetry($Recovery, [DateTime]$Now) {
    $Recovery.Failures = [Math]::Min(6, $Recovery.Failures + 1)
    $delay = [int][Math]::Min(60, [Math]::Pow(2, $Recovery.Failures))
    $Recovery.RetryAt = $Now.AddSeconds($delay)
    $Recovery.UnhealthySince = $null
    $Recovery.HealthySince = $null
    $delay
}

function Test-LiveRestart($Recovery, [bool]$Healthy, [DateTime]$Now, [int]$GraceSeconds) {
    if ($Healthy) {
        $Recovery.UnhealthySince = $null
        if ($null -eq $Recovery.HealthySince) { $Recovery.HealthySince = $Now }
        if (($Now - $Recovery.HealthySince).TotalSeconds -ge 60) { $Recovery.Failures = 0 }
        return $false
    }
    $Recovery.HealthySince = $null
    if ($null -eq $Recovery.UnhealthySince) { $Recovery.UnhealthySince = $Now }
    ($Now - $Recovery.UnhealthySince).TotalSeconds -ge $GraceSeconds
}
