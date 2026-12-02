[CmdletBinding()]
param([switch]$AsJson)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows/live/Live.Common.ps1')

$status = Get-LiveConnection
if ($AsJson) { $status | ConvertTo-Json -Compress }
else { $status }
