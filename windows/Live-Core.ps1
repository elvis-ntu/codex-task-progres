# Shared Windows PowerShell 5.1 helpers. Credentials are never accepted on the command line.
$script:LiveHome = Join-Path $env:LOCALAPPDATA 'CodexTaskProgressLive'
$script:LiveTask = 'CodexTaskProgressLive'
. (Join-Path $PSScriptRoot 'Live-Deployment.ps1')
function Get-LiveRetryDelay([int]$Failures) {
    return [int][Math]::Min(120, 5 * [Math]::Pow(2, [Math]::Min(5, [Math]::Max(0, $Failures - 1))))
}
function Get-LivePlaintext([Security.SecureString]$Secret) {
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secret)
    try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
function Get-LiveSettings {
    Get-Content -LiteralPath (Join-Path $script:LiveHome 'settings.json') -Raw | ConvertFrom-Json
}
function Get-LiveKey {
    Get-LivePlaintext (ConvertTo-SecureString (Get-Content -LiteralPath (Join-Path $script:LiveHome 'runtime.dpapi') -Raw).Trim())
}
# Native key is separate from the OpenAI tunnel credential and is DPAPI-protected.
function Get-LiveNativeKey {
    Add-Type -AssemblyName System.Security
    $cipher = [Convert]::FromBase64String([IO.File]::ReadAllText((Join-Path $script:LiveHome 'native.dpapi')).Trim())
    $bytes = [Security.Cryptography.ProtectedData]::Unprotect($cipher, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
    try {
        if ($bytes.Length -ne 32) { throw 'Invalid native installation key.' }
        return [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
    } finally { [Array]::Clear($bytes, 0, $bytes.Length) }
}
function New-LiveStartInfo {
    param([ValidateSet('Relay','Tunnel')][string]$Kind, $Settings, [string]$ApiKey, [string]$NativeKey)
    $info = New-Object Diagnostics.ProcessStartInfo
    $info.WorkingDirectory = $Settings.Root
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    # Do not persist third-party output: it may include sensitive data.
    foreach ($name in @('CONTROL_PLANE_API_KEY','OPENAI_API_KEY','TUNNEL_ID','CONTROL_PLANE_TUNNEL_ID','MCP_SERVER_URL','CTP_NATIVE_INSTALL_KEY')) {
        $info.EnvironmentVariables.Remove($name)
    }
    if ($Kind -eq 'Relay') {
        $info.FileName = $Settings.Node
        $info.Arguments = 'live-server.mjs'
        $info.EnvironmentVariables['HOST'] = '127.0.0.1'
        $info.EnvironmentVariables['PORT'] = '8789'
        if ($Settings.NativeSession -eq $true) {
            if ($NativeKey -cnotmatch '^[0-9a-f]{64}$') { throw 'Native installation key missing or invalid.' }
            $info.EnvironmentVariables['CTP_NATIVE_INSTALL_KEY'] = $NativeKey
        }
    } else {
        $info.FileName = $Settings.Tunnel
        $info.Arguments = 'run --health.listen-addr 127.0.0.1:8790'
        # Use the official OpenAI tunnel-client configuration variable.
        $info.EnvironmentVariables['CONTROL_PLANE_TUNNEL_ID'] = $Settings.TunnelId
        $info.EnvironmentVariables['MCP_SERVER_URL'] = 'http://127.0.0.1:8789/mcp'
        $info.EnvironmentVariables['CONTROL_PLANE_API_KEY'] = $ApiKey
    }
    return $info
}

# Windows job object: close the supervisor's handle and its owned child dies too.
# Never identify or kill arbitrary processes by executable name or port.
if (-not ('TaskProgress.LiveJob' -as [type])) {
    Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;
namespace TaskProgress {
  public sealed class LiveJob : IDisposable {
    [StructLayout(LayoutKind.Sequential)] struct Basic {
      public long PerProcessUserTimeLimit, PerJobUserTimeLimit;
      public uint LimitFlags;
      public UIntPtr MinimumWorkingSetSize, MaximumWorkingSetSize;
      public uint ActiveProcessLimit;
      public UIntPtr Affinity;
      public uint PriorityClass, SchedulingClass;
    }
    [StructLayout(LayoutKind.Sequential)] struct Io {
      public ulong ReadOperationCount, WriteOperationCount, OtherOperationCount,
        ReadTransferCount, WriteTransferCount, OtherTransferCount;
    }
    [StructLayout(LayoutKind.Sequential)] struct Extended {
      public Basic BasicLimitInformation;
      public Io IoInfo;
      public UIntPtr ProcessMemoryLimit, JobMemoryLimit, PeakProcessMemoryUsed, PeakJobMemoryUsed;
    }
    [DllImport("kernel32.dll", SetLastError=true, CharSet=CharSet.Unicode)]
    static extern SafeFileHandle CreateJobObject(IntPtr attributes, string name);
    [DllImport("kernel32.dll", SetLastError=true)]
    static extern bool SetInformationJobObject(SafeFileHandle job, int kind, ref Extended info, uint size);
    [DllImport("kernel32.dll", SetLastError=true)]
    static extern bool AssignProcessToJobObject(SafeFileHandle job, IntPtr process);
    readonly SafeFileHandle handle;
    public LiveJob() {
      handle = CreateJobObject(IntPtr.Zero, null);
      if (handle.IsInvalid) throw new Win32Exception();
      var limits = new Extended();
      limits.BasicLimitInformation.LimitFlags = 0x2000; // KILL_ON_JOB_CLOSE
      if (!SetInformationJobObject(handle, 9, ref limits, (uint)Marshal.SizeOf(typeof(Extended)))) {
        int error = Marshal.GetLastWin32Error(); handle.Dispose(); throw new Win32Exception(error);
      }
    }
    public void Add(IntPtr process) {
      if (!AssignProcessToJobObject(handle, process)) throw new Win32Exception();
    }
    public void Dispose() { handle.Dispose(); }
  }
}
'@
}
function Start-LiveChild([Diagnostics.ProcessStartInfo]$Info) {
    $job = New-Object TaskProgress.LiveJob
    $process = $null
    try {
        $process = [Diagnostics.Process]::Start($Info)
        $job.Add($process.Handle)
        return [pscustomobject]@{ Process = $process; Job = $job }
    } catch {
        if ($null -ne $process) {
            try { if (-not $process.HasExited) { $process.Kill() } } catch {}
            $process.Dispose()
        }
        $job.Dispose()
        throw
    }
}
function Stop-LiveChild($Child) {
    if ($null -ne $Child) { $Child.Job.Dispose() }
}
function Test-LiveHttp([string]$Url, [int]$ExpectedStatus) {
    # A 401 from the capability-protected route proves the relay handler is responding.
    try {
        $request = [Net.HttpWebRequest]::Create($Url)
        $request.Proxy = $null
        $request.Timeout = 1500
        $request.ReadWriteTimeout = 1500
        $request.AllowAutoRedirect = $false
        $response = $request.GetResponse()
        try { return ([int]$response.StatusCode -eq $ExpectedStatus) } finally { $response.Dispose() }
    } catch [Net.WebException] {
        $response = $_.Exception.Response
        if ($null -eq $response) { return $false }
        try { return ([int]$response.StatusCode -eq $ExpectedStatus) } finally { $response.Dispose() }
    } catch { return $false }
}
function Assert-LiveDeployment([string]$Root) {
    $settings = Get-LiveSettings
    $task = Get-ScheduledTask -TaskName $script:LiveTask -TaskPath '\' -ErrorAction Stop
    $info = Get-LiveDeploymentInfo $Root $settings $task (Join-Path $script:LiveHome 'TaskProgressLive.exe')
    if (-not $info.CheckoutMatchesConfiguration -or -not $info.ScheduleMatchesConfiguration) {
        throw 'Checkout, configured root and scheduled action do not agree. Run Check-Connection.ps1. For an intentional move, run Install-AutoStart.ps1 from the new root with the same Windows account.'
    }
    if ($task.State -eq 'Disabled') { throw 'Startup task is disabled; enable it explicitly first.' }
    if (-not $info.ExpectedRelayVersion) { throw 'Cannot determine the Relay version in this checkout.' }
    return [pscustomobject]@{ Settings = $settings; Task = $task; Version = $info.ExpectedRelayVersion }
}
function Get-LiveStatus {
    $task = Get-ScheduledTask -TaskName $script:LiveTask -TaskPath '\' -ErrorAction SilentlyContinue
    $settings = $null
    try { $settings = Get-LiveSettings } catch {}
    $info = Get-LiveDeploymentInfo (Split-Path $PSScriptRoot -Parent) $settings $task (Join-Path $script:LiveHome 'TaskProgressLive.exe')
    $health = Get-LiveRelayHealth
    $webVersion = Get-LiveWebPackageVersion $info.CheckoutRoot
    $builtVersion = Get-LiveWebPackageVersion $info.CheckoutRoot -Built
    $fields = [ordered]@{
        ProductVersion = $info.ExpectedRelayVersion
        WebAndRelayVersionMatches = (-not [string]::IsNullOrWhiteSpace($info.ExpectedRelayVersion) -and $webVersion -ceq $info.ExpectedRelayVersion -and $builtVersion -ceq $info.ExpectedRelayVersion -and $health.Version -ceq $info.ExpectedRelayVersion)
        WebPackageVersion = $webVersion
        BuiltWebPackageVersion = $builtVersion
        WebPackageVersionMatches = (-not [string]::IsNullOrWhiteSpace($webVersion) -and $webVersion -ceq $builtVersion)
        Relay = Test-LiveHttp 'http://127.0.0.1:8789/progress-state' 401
        RelayVersion = $health.Version
        ExpectedRelayVersion = $info.ExpectedRelayVersion
        RelayVersionMatches = Test-LiveRelayVersion $health $info.ExpectedRelayVersion ($settings.NativeSession -eq $true)
        NativeSession = $health.NativeSession
        NativeRecovery = $health.NativeRecovery
        TunnelHealth = Test-LiveHttp 'http://127.0.0.1:8790/healthz' 200
        TunnelReady = Test-LiveHttp 'http://127.0.0.1:8790/readyz' 200
        McpSession = 'Not verified; test in ChatGPT'
        AutoStart = ($null -ne $task -and $task.State -ne 'Disabled')
        CheckoutRoot = $info.CheckoutRoot
        ConfiguredRoot = $info.ConfiguredRoot
        ScheduledRoot = $info.ScheduledRoot
        CheckoutMatchesConfiguration = $info.CheckoutMatchesConfiguration
        ScheduleMatchesConfiguration = $info.ScheduleMatchesConfiguration
    }
    [pscustomobject]$fields
}
function Write-LiveLog([string]$Message) {
    # Only fixed supervisor event strings are passed here; no URLs, keys or child output.
    $path = Join-Path $script:LiveHome 'supervisor.log'
    if ((Test-Path -LiteralPath $path) -and (Get-Item -LiteralPath $path).Length -gt 1048576) {
        Move-Item -LiteralPath $path -Destination ($path + '.old') -Force
    }
    Add-Content -LiteralPath $path -Value ((Get-Date -Format o) + ' ' + $Message) -Encoding UTF8
}

# Compile a GUI-subsystem executable, not a hidden console application.
function New-LiveLauncher([string]$OutputPath) {
    $compiler = Join-Path ([Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory()) 'csc.exe'
    if (-not (Test-Path -LiteralPath $compiler)) { throw 'Windows .NET Framework C# compiler not found.' }
    $source = Join-Path $PSScriptRoot 'Live-Launcher.cs'
    $icon = Join-Path $PSScriptRoot 'progress-ready.ico'
    & $compiler /nologo /target:winexe /optimize+ ("/out:" + $OutputPath) ("/win32icon:" + $icon) $source
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $OutputPath)) { throw 'Could not build the background launcher.' }
}
function New-LiveScheduledAction([string]$Root, [string]$Launcher) {
    $supervisor = Join-Path $Root 'windows\Live-Supervisor.ps1'
    New-ScheduledTaskAction -Execute $Launcher -Argument ('"' + $supervisor + '"') -WorkingDirectory $Root
}
