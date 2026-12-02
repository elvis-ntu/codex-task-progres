[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows/live/Live.Common.ps1')

Invoke-LiveManagement {
    Stop-LiveTask
    if ([IO.Directory]::Exists($LiveDirectory)) {
        [IO.File]::Delete($LiveStatus)
        [IO.File]::Delete($LiveTunnelHealth)
    }
}
