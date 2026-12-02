$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows\Live-Core.ps1')
Get-LiveStatus | Format-List
Write-Host 'Local endpoint responses do not prove a valid ChatGPT MCP session.'
