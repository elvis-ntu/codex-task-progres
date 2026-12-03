# Restart only the managed installation, from its registered checkout.
# Stop-Live waits for owned services and ports to stop; Start-Live verifies
# the expected Relay version and Native Session mode. No fixed sleep needed.
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows\Live-Core.ps1')
$null = Assert-LiveDeployment $PSScriptRoot
& (Join-Path $PSScriptRoot 'Stop-Live.ps1')
& (Join-Path $PSScriptRoot 'Start-Live.ps1')
Write-Host 'Managed services restarted. Verify the Edge/Chrome panel in a real ChatGPT conversation.'
