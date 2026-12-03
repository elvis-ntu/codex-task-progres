$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows\Live-Core.ps1')
Get-LiveStatus | Format-List
Write-Host 'Both path checks and RelayVersionMatches should be True. Local health does not prove a valid ChatGPT MCP session.'
