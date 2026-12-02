function Get-LiveTunnelClient([string]$Path) {
    if ($Path) { return (Get-Item -LiteralPath $Path).FullName }
    $existing = Get-Command tunnel-client.exe, tunnel-client-runtime.exe -CommandType Application -ErrorAction SilentlyContinue |
        Select-Object -First 1
    if ($existing) { return $existing.Source }

    $version = 'v0.0.21'
    $architecture = $env:PROCESSOR_ARCHITEW6432
    if (-not $architecture) { $architecture = $env:PROCESSOR_ARCHITECTURE }
    $checksums = @{
        AMD64 = 'd991623bd171049e2100b402d72af7ebc8edf558051ae8fc924173373d1611a8'
        ARM64 = '8a69df74b05d1ef64815b3ed21bb8d1fa49b10795ae4d32c369621d666ca3158'
    }
    if (-not $checksums.ContainsKey($architecture)) { throw 'Supply a supported tunnel-client.exe with -TunnelClientPath.' }
    $asset = 'tunnel-client-runtime-{0}-windows-{1}' -f $version, $architecture.ToLowerInvariant()
    $destination = Join-Path $LiveDirectory $asset
    $binary = Join-Path $destination 'tunnel-client-runtime.exe'
    if ([IO.File]::Exists($binary)) { return $binary }

    $staging = Join-Path $LiveDirectory ('download-' + [guid]::NewGuid().ToString('N'))
    try {
        [void][IO.Directory]::CreateDirectory($staging)
        $zip = Join-Path $staging 'release.zip'
        $url = "https://github.com/openai/tunnel-client/releases/download/$version/$asset.zip"
        $protocol = [Net.ServicePointManager]::SecurityProtocol
        try {
            [Net.ServicePointManager]::SecurityProtocol = $protocol -bor [Net.SecurityProtocolType]::Tls12
            Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $zip -TimeoutSec 90
        } finally {
            [Net.ServicePointManager]::SecurityProtocol = $protocol
        }
        if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $checksums[$architecture]) {
            throw 'Tunnel Client release checksum did not match.'
        }
        $extracted = Join-Path $staging 'extracted'
        Expand-Archive -LiteralPath $zip -DestinationPath $extracted
        if (-not [IO.File]::Exists((Join-Path $extracted 'tunnel-client-runtime.exe'))) {
            throw 'The Tunnel Client release did not contain the expected executable.'
        }
        [IO.Directory]::Move($extracted, $destination)
        $binary
    } finally {
        if ([IO.Directory]::Exists($staging)) { Remove-Item -LiteralPath $staging -Recurse -Force }
    }
}
