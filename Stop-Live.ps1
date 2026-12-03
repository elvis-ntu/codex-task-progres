$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows\Live-Core.ps1')
Stop-LiveManagedTask -TaskName $script:LiveTask
Write-Host 'Managed services stopped; loopback ports 8789/8790 are free.'
