param([switch]$RemoveCredentials)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows\Live-Core.ps1')
& (Join-Path $PSScriptRoot 'Stop-Live.ps1')
if (Get-ScheduledTask -TaskName $script:LiveTask -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $script:LiveTask -Confirm:$false
}
$launcher = Join-Path $script:LiveHome 'TaskProgressLive.exe'
if (Test-Path -LiteralPath $launcher) {
    $deadline = [DateTime]::UtcNow.AddSeconds(10)
    do {
        try { Remove-Item -LiteralPath $launcher -Force -ErrorAction Stop; break }
        catch {
            if ([DateTime]::UtcNow -ge $deadline) { throw }
            Start-Sleep -Milliseconds 250
        }
    } while ($true)
}
if ($RemoveCredentials) {
    foreach ($name in @('runtime.dpapi','settings.json')) {
        $path = Join-Path $script:LiveHome $name
        if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force }
    }
}
Write-Host 'Startup removed. Logs retained; credentials retained unless -RemoveCredentials was specified.'
