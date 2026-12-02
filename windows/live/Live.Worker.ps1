function Write-LiveLog([string]$Message) {
    if ([IO.File]::Exists($LiveLog) -and (Get-Item -LiteralPath $LiveLog).Length -gt 1MB) {
        Move-Item -LiteralPath $LiveLog -Destination ($LiveLog + '.previous') -Force
    }
    Add-Content -LiteralPath $LiveLog -Value ('{0:o} {1}' -f [DateTime]::UtcNow, $Message) -Encoding UTF8
}

function Get-LiveHttp([string]$Url, [switch]$Json) {
    try {
        $request = [Net.HttpWebRequest]::Create($Url)
        $request.Proxy = $null
        $request.AllowAutoRedirect = $false
        $request.Timeout = 1500
        $request.ReadWriteTimeout = 1500
        $response = $request.GetResponse()
        try {
            if ($response.StatusCode -ne 200) { return }
            if (-not $Json) { return $true }
            $reader = New-Object IO.StreamReader($response.GetResponseStream())
            try {
                $buffer = New-Object 'char[]' 32769
                $length = $reader.ReadBlock($buffer, 0, $buffer.Length)
                if ($length -gt 0 -and $length -lt $buffer.Length) {
                    (-join $buffer[0..($length - 1)]) | ConvertFrom-Json
                }
            } finally { $reader.Dispose() }
        } finally { $response.Dispose() }
    } catch [Net.WebException] {
        if ($_.Exception.Response) { $_.Exception.Response.Dispose() }
    } catch {
        # Read/parse errors mean the probe is unavailable. Never log response text.
    }
}

function Start-LiveChild([string]$Component) {
    $start = New-Object Diagnostics.ProcessStartInfo
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    $start.EnvironmentVariables.Clear()
    $variables = @('SystemRoot', 'SystemDrive', 'WINDIR', 'TEMP', 'TMP', 'USERPROFILE', 'PATH')
    if ($Component -eq 'Tunnel') { $variables += 'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY' }
    foreach ($name in $variables) {
        $value = [Environment]::GetEnvironmentVariable($name)
        if ($value) { $start.EnvironmentVariables[$name] = $value }
    }
    if ($Component -eq 'Relay') {
        $start.FileName = $config.Node
        $start.WorkingDirectory = $LiveRoot
        $start.Arguments = 'live-server.mjs'
        $start.EnvironmentVariables['HOST'] = '127.0.0.1'
        $start.EnvironmentVariables['PORT'] = [string]$config.RelayPort
    } else {
        [IO.File]::Delete($LiveTunnelHealth)
        $start.FileName = $config.TunnelClient
        $start.WorkingDirectory = $LiveDirectory
        $start.Arguments = (
            'run --control-plane.tunnel-id {0} --control-plane.api-key env:CONTROL_PLANE_API_KEY ' +
            '--mcp.server-url {1}/mcp --health.listen-addr 127.0.0.1:0 --health.url-file "{2}"'
        ) -f $config.TunnelId, $relayOrigin, $LiveTunnelHealth
        $secret = ConvertTo-SecureString -String $config.RuntimeKey
        $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
        try {
            $start.EnvironmentVariables['CONTROL_PLANE_API_KEY'] = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
        } finally {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
            $secret.Dispose()
        }
    }
    $child = New-Object Diagnostics.Process
    $child.StartInfo = $start
    $started = $false
    try {
        $started = $child.Start()
        if (-not $started) { throw 'Process could not start.' }
        # Drain both streams. Logs contain only supervisor-generated diagnostics.
        $child.BeginOutputReadLine()
        $child.BeginErrorReadLine()
        $child
    } catch {
        if ($started) { Stop-LiveChild $child }
        else { $child.Dispose() }
        throw
    } finally {
        $start.EnvironmentVariables.Remove('CONTROL_PLANE_API_KEY')
    }
}

function Stop-LiveChild([Diagnostics.Process]$Child) {
    if (-not $Child.HasExited) {
        try { $Child.Kill() }
        catch [InvalidOperationException] { if (-not $Child.HasExited) { throw } }
        if (-not $Child.WaitForExit(5000)) { throw 'Managed child did not exit.' }
    }
    $Child.Dispose()
}

function Get-LiveTunnelPoll([string]$Origin) {
    $health = Get-LiveHttp "$Origin/health/control-plane" -Json
    if ($health.schema_version -ne 1 -or $health.component -ne 'control-plane') { return 'Unverified' }
    $httpStatus = $health.details.http_status
    if ($httpStatus -in 401, 403) { return "Rejected (HTTP $httpStatus)" }
    if ($health.details.consecutive_failures -gt 0) { return 'Retrying after poll failure' }
    if ($health.details.last_success) {
        $lastSuccess = [DateTimeOffset]::MinValue
        if ([DateTimeOffset]::TryParse([string]$health.details.last_success, [ref]$lastSuccess) -and
            $lastSuccess -gt [DateTimeOffset]::UtcNow.AddSeconds(-90)) {
            return 'Recent successful poll'
        }
    }
    'No recent successful poll'
}
