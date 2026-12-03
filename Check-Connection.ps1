# Read-only: optionally compare the public ID from the active Edge extension.
param([string]$ExtensionId)
$ErrorActionPreference = 'Stop'
if ($ExtensionId -and $ExtensionId -cnotmatch '^[a-p]{32}$') {
    throw 'Use the complete 32-letter extension ID from edge://extensions, not a key.'
}
. (Join-Path $PSScriptRoot 'windows\Live-Core.ps1')
Get-LiveStatus | Format-List
Get-LiveEdgeRegistrationInfo $script:LiveHome $ExtensionId | Format-List
Write-Host 'Both path checks and RelayVersionMatches should be True.'
Write-Host 'For Native Session in Edge, EdgeCurrentUserRegistrationMatches should be True; compare NativeOriginId with the active extension ID in edge://extensions.'
Write-Host 'The registration check covers the current Windows user only. Local health and registration do not prove an Edge host launch or a valid ChatGPT MCP session.'
