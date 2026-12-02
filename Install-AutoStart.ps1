[CmdletBinding()]
param(
    [string]$TunnelId,
    [SecureString]$RuntimeApiKey,
    [string]$TunnelClientPath,
    [ValidateRange(1, 65535)][int]$RelayPort = 8789
)

$ErrorActionPreference = 'Stop'
if ($PSVersionTable.PSEdition -ne 'Desktop' -or $PSVersionTable.PSVersion -lt [version]'5.1') {
    throw 'Run the installer in Windows PowerShell 5.1 (powershell.exe).'
}
. (Join-Path $PSScriptRoot 'windows/live/Live.Common.ps1')
. (Join-Path $PSScriptRoot 'windows/live/Live.Install.ps1')

$hasRelayPort = $PSBoundParameters.ContainsKey('RelayPort')
Invoke-LiveManagement {
    $existing = Read-LiveJson $LiveConfig
    if ($existing -and $existing.Root -ne $LiveRoot) {
        throw 'Task Progress Live is installed from another checkout. Uninstall it before moving it.'
    }
    $id = $TunnelId
    if (-not $id) { $id = $existing.TunnelId }
    if (-not $id) { $id = Read-Host 'Secure MCP Tunnel ID' }
    if ($id -cnotmatch '^tunnel_(?:[a-z0-9]{4}_)?[a-z0-9]{32}$') {
        throw 'Enter a valid Secure MCP Tunnel ID from the OpenAI Platform.'
    }
    $port = $RelayPort
    $key = $RuntimeApiKey
    $encrypted = $existing.RuntimeKey
    if (-not $key -and (-not $encrypted -or $id -ne $existing.TunnelId)) {
        $key = Read-Host 'Restricted Tunnel runtime API key' -AsSecureString
    }
    if ($key) {
        if ($key.Length -eq 0) { throw 'A runtime API key is required.' }
        $encrypted = ConvertFrom-SecureString -SecureString $key
    }
    if (-not $hasRelayPort -and $existing) { $port = $existing.RelayPort }

    $node = (Get-Command node.exe -CommandType Application).Source
    $version = & $node --version
    if ($LASTEXITCODE -ne 0 -or $version -notmatch '^v\d+\.\d+\.\d+$' -or
        [version]($version.Substring(1)) -lt [version]'20.12.0') {
        throw 'Install Node.js 20.12 or later and reopen Windows PowerShell.'
    }
    $npm = (Get-Command npm.cmd -CommandType Application).Source
    [void][IO.Directory]::CreateDirectory($LiveDirectory)
    $path = $TunnelClientPath
    if (-not $path -and $existing -and [IO.File]::Exists($existing.TunnelClient)) { $path = $existing.TunnelClient }
    $tunnel = Get-LiveTunnelClient $path
    # Check that the selected foreground executable supports private health discovery.
    $help = (& $tunnel run --help 2>$null) -join "`n"
    if ($LASTEXITCODE -ne 0 -or $help -notmatch '--health\.url-file' -or
        $help -notmatch '--mcp\.server-url' -or $help -notmatch '--control-plane\.api-key') {
        throw 'Select a supported OpenAI Tunnel Client Windows executable.'
    }

    Stop-LiveTask
    Push-Location -LiteralPath $LiveRoot
    try {
        & $npm ci --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw 'npm ci failed. Rerun the installer after resolving the dependency error.' }
    } finally { Pop-Location }

    Write-LiveJson $LiveConfig ([ordered]@{
        Root = $LiveRoot
        Node = $node
        TunnelClient = $tunnel
        TunnelId = $id
        RuntimeKey = $encrypted
        RelayPort = $port
    })
    if (-not (Get-LiveTask -Tray)) { Register-LiveTask -Tray }
    if (-not (Get-LiveTask)) { Register-LiveTask }
    [IO.File]::Delete($LiveStatus)
    (Get-LiveTask) | Start-ScheduledTask
    Write-Output 'Task Progress Live installed. Open the tray icon or run Check-Connection.ps1 for status.'
}
