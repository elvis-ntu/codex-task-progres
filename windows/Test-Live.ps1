# Run on Windows PowerShell 5.1. No real API key, tunnel or ChatGPT account is needed.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$script:passed = 0
function Assert-That([bool]$Condition, [string]$Message) {
    if (-not $Condition) { throw $Message }
    $script:passed++
    Write-Host "PASS: $Message"
}

# Parse every new PowerShell entrypoint before running behavioral tests.
$files = @(Get-ChildItem -Path $PSScriptRoot -Filter '*.ps1') + @(Get-ChildItem -Path $root -Filter '*-Live.ps1') + @(Get-ChildItem -Path $root -Filter '*-AutoStart.ps1') + @(Get-ChildItem -Path $root -Filter 'Check-Connection.ps1') + @(Get-ChildItem -Path $root -Filter 'Enable-NativeSession.ps1')
foreach ($file in $files) {
    $tokens = $null
    $errors = $null
    [void][System.Management.Automation.Language.Parser]::ParseFile($file.FullName, [ref]$tokens, [ref]$errors)
    Assert-That ($errors.Count -eq 0) ("Parse " + $file.Name + ": " + ($errors -join '; '))
}

# Load the implementation only after all entrypoints have passed the real parser.
. (Join-Path $PSScriptRoot 'Live-Core.ps1')

# The public policy seam must apply a bounded, increasing retry delay.
Assert-That ((Get-LiveRetryDelay 1) -eq 5) 'First failure waits five seconds'
Assert-That ((Get-LiveRetryDelay 3) -eq 20) 'Third failure waits twenty seconds'
Assert-That ((Get-LiveRetryDelay 100) -eq 120) 'Persistent failure is capped at two minutes'

# Child command boundary: a fake credential may reach only the tunnel process environment.
$old = $env:CONTROL_PLANE_API_KEY
$env:CONTROL_PLANE_API_KEY = 'fake-inherited-key'
try {
    $settings = [pscustomobject]@{ Root = $root; Node = (Get-Command node.exe -CommandType Application).Source; Tunnel = (Join-Path $PSHOME 'powershell.exe'); TunnelId = 'tunnel_test' }
    $relayInfo = New-LiveStartInfo -Kind Relay -Settings $settings
    $tunnelInfo = New-LiveStartInfo -Kind Tunnel -Settings $settings -ApiKey 'fake-runtime-key'
    Assert-That (-not $relayInfo.EnvironmentVariables.ContainsKey('CONTROL_PLANE_API_KEY')) 'Relay never inherits runtime API key'
    Assert-That ($relayInfo.EnvironmentVariables['HOST'] -eq '127.0.0.1') 'Relay binds only to loopback'
    Assert-That ($tunnelInfo.EnvironmentVariables['CONTROL_PLANE_API_KEY'] -eq 'fake-runtime-key') 'Tunnel receives explicit runtime key'
    Assert-That (-not $tunnelInfo.Arguments.Contains('fake-runtime-key')) 'Runtime key is not a command-line argument'
    Assert-That ($tunnelInfo.EnvironmentVariables['MCP_SERVER_URL'] -eq 'http://127.0.0.1:8789/mcp') 'Tunnel targets the existing relay'
    Assert-That ($tunnelInfo.EnvironmentVariables['CONTROL_PLANE_TUNNEL_ID'] -eq $settings.TunnelId) 'Official control-plane tunnel ID is provided'
    Assert-That (-not $relayInfo.EnvironmentVariables.ContainsKey('CONTROL_PLANE_TUNNEL_ID')) 'Relay does not inherit control-plane tunnel ID'
    Assert-That (-not $tunnelInfo.EnvironmentVariables.ContainsKey('TUNNEL_ID')) 'Obsolete tunnel variable is removed'
} finally { $env:CONTROL_PLANE_API_KEY = $old }

# Native configuration is explicit, persisted by the installer, and scoped to Relay.
$oldNative = $env:CTP_NATIVE_INSTALL_KEY
$env:CTP_NATIVE_INSTALL_KEY = 'b' * 64
try {
    $legacyRelay = New-LiveStartInfo -Kind Relay -Settings $settings
    Assert-That (-not $legacyRelay.EnvironmentVariables.ContainsKey('CTP_NATIVE_INSTALL_KEY')) 'Legacy relay ignores inherited native key'
    $settings | Add-Member -NotePropertyName NativeSession -NotePropertyValue $true -Force
    $fakeNative = 'a' * 64
    $nativeRelay = New-LiveStartInfo -Kind Relay -Settings $settings -NativeKey $fakeNative
    $nativeTunnel = New-LiveStartInfo -Kind Tunnel -Settings $settings -ApiKey 'fake-runtime-key' -NativeKey $fakeNative
    Assert-That ($nativeRelay.EnvironmentVariables['CTP_NATIVE_INSTALL_KEY'] -eq $fakeNative) 'Native relay receives its explicit installation key'
    Assert-That (-not $nativeTunnel.EnvironmentVariables.ContainsKey('CTP_NATIVE_INSTALL_KEY')) 'Tunnel never receives native key'
    Assert-That (-not $nativeRelay.Arguments.Contains($fakeNative)) 'Native key is never in the command line'
    $invalidRejected = $false
    try { $null = New-LiveStartInfo -Kind Relay -Settings $settings -NativeKey 'invalid' } catch { $invalidRejected = $true }
    Assert-That $invalidRejected 'Native mode never silently starts without a valid key'
} finally { $env:CTP_NATIVE_INSTALL_KEY = $oldNative }

# Verify the native host compiles using the same .NET Framework compiler as setup.
$nativeExe = Join-Path ([IO.Path]::GetTempPath()) ('TaskProgress-native-test-' + [Guid]::NewGuid().ToString('N') + '.exe')
try {
    $compiler = Join-Path ([Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory()) 'csc.exe'
    $source = Join-Path $PSScriptRoot 'Native-Bootstrap.cs'
    & $compiler /nologo /target:exe /reference:System.Security.dll /reference:System.Web.Extensions.dll ("/out:" + $nativeExe) $source
    Assert-That ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath $nativeExe)) 'Native Messaging host compiles'
} finally {
    if (Test-Path -LiteralPath $nativeExe) { Remove-Item -LiteralPath $nativeExe -Force }
}

# Verify the actual Windows executable subsystem, not just a hidden-window switch.
$testLauncher = Join-Path ([IO.Path]::GetTempPath()) ('TaskProgress-test-' + [Guid]::NewGuid().ToString('N') + '.exe')
try {
    New-LiveLauncher $testLauncher
    $bytes = [IO.File]::ReadAllBytes($testLauncher)
    $pe = [BitConverter]::ToInt32($bytes, 60)
    $subsystem = [BitConverter]::ToUInt16($bytes, $pe + 24 + 68)
    Assert-That ($subsystem -eq 2) 'Launcher uses Windows GUI subsystem (not console)'
    $action = New-LiveScheduledAction -Root $root -Launcher $testLauncher
    Assert-That ($action.Execute -eq $testLauncher) 'Scheduled task starts the GUI launcher'
    Assert-That ($action.Arguments -eq ('"' + (Join-Path $root 'windows\Live-Supervisor.ps1') + '"')) 'Task passes the quoted supervisor path'
    Assert-That ($relayInfo.CreateNoWindow -and $tunnelInfo.CreateNoWindow) 'Relay and Tunnel request no console'
    Add-Type -AssemblyName System.Drawing
    foreach ($name in @('progress-ready.ico', 'progress-waiting.ico')) {
        $icon = New-Object Drawing.Icon (Join-Path $PSScriptRoot $name)
        try { Assert-That ($icon.Width -gt 0) ("Valid custom icon: " + $name) }
        finally { $icon.Dispose() }
    }
} finally {
    if (Test-Path -LiteralPath $testLauncher) { Remove-Item -LiteralPath $testLauncher -Force }
}

# Check the real OS security and lifetime boundaries (only synthetic credentials and a harmless child).
$secure = ConvertTo-SecureString 'fake-runtime-key' -AsPlainText -Force
$encrypted = ConvertFrom-SecureString $secure
Assert-That (-not $encrypted.Contains('fake-runtime-key')) 'DPAPI ciphertext does not contain the cleartext'
$roundTrip = ConvertTo-SecureString $encrypted
Assert-That ((Get-LivePlaintext $roundTrip) -eq 'fake-runtime-key') 'DPAPI round-trip works for current user'
$info = New-Object System.Diagnostics.ProcessStartInfo
$info.FileName = Join-Path $PSHOME 'powershell.exe'
$info.Arguments = '-NoProfile -NonInteractive -Command "Start-Sleep -Seconds 60"'
$info.UseShellExecute = $false
$info.CreateNoWindow = $true
$child = $null
try {
    $child = Start-LiveChild $info
    Assert-That (-not $child.Process.HasExited) 'Supervisor starts an owned child'
    Stop-LiveChild $child
    Assert-That ($child.Process.WaitForExit(5000)) 'Closing the job terminates the owned child'
} finally {
    if ($null -ne $child) { Stop-LiveChild $child; $child.Process.Dispose() }
}
Write-Host "Passed $script:passed assertions."
