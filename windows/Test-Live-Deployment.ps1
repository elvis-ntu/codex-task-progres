# Windows PowerShell 5.1 parser and deterministic task-command fixtures.
# No real scheduled task, local credential, tunnel, or installed service is mutated.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$script:passed = 0
function Assert-That([bool]$Condition, [string]$Message) {
    if (-not $Condition) { throw $Message }
    $script:passed++
    Write-Host "PASS: $Message"
}
foreach ($file in @('Install-AutoStart.ps1','Start-Live.ps1','Stop-Live.ps1','Restart-Live.ps1','Enable-NativeSession.ps1','Check-Connection.ps1','Update-Live.ps1','windows\Live-Core.ps1','windows\Live-Deployment.ps1','windows\Live-Supervisor.ps1')) {
    $tokens = $null; $errors = $null
    [void][System.Management.Automation.Language.Parser]::ParseFile((Join-Path $root $file),[ref]$tokens,[ref]$errors)
    Assert-That ($errors.Count -eq 0) ("Parse " + $file + ": " + ($errors -join '; '))
}
. (Join-Path $PSScriptRoot 'Live-Deployment.ps1')
function New-FixtureAction([string]$Path) {
    [pscustomobject]@{Execute='C:\Fixture\TaskProgressLive.exe'; WorkingDirectory=$Path; Arguments=('"'+(Join-Path $Path 'windows\Live-Supervisor.ps1')+'"')}
}
function Get-ScheduledTask {
    [CmdletBinding()] param($TaskName,$TaskPath)
    return $script:currentTask
}
function Set-ScheduledTask {
    [CmdletBinding()] param($TaskName,$TaskPath,$Action)
    $script:sets++
    if ($script:deny) { Write-Error 'Simulated access denied'; return }
    if (-not $script:ignoreWrite) { $script:currentTask.Actions=@($Action) }
}
$script:sets=0; $script:registers=0; $script:deny=$false; $script:ignoreWrite=$false
$old=New-FixtureAction 'C:\Fixture\old'
$new=New-FixtureAction 'C:\Fixture\new'
$script:currentTask=[pscustomobject]@{State='Ready';Actions=@($old);Principal='original-owner';Triggers='original-trigger'}
$register={ $script:registers++; $script:currentTask=[pscustomobject]@{State='Ready';Actions=@($new)} }
Assert-That ((Ensure-LiveScheduledAction $script:currentTask $old $register) -eq 'unchanged') 'Same-path routine update skips protected task mutation'
Assert-That ($script:sets -eq 0 -and $script:registers -eq 0) 'No schedule writes on routine update'
$script:deny=$true; $applied=$false; $rejected=$false
try { $null=Ensure-LiveScheduledAction $script:currentTask $new $register; $applied=$true } catch { $rejected=$true }
Assert-That ($rejected -and -not $applied -and (Test-LiveActionMatches $script:currentTask $old)) 'Access denied aborts before file application'
$script:deny=$false; $script:ignoreWrite=$true; $rejected=$false
try { $null=Ensure-LiveScheduledAction $script:currentTask $new $register } catch { $rejected=$true }
Assert-That $rejected 'A write that did not take effect fails read-back'
$script:ignoreWrite=$false
Assert-That ((Ensure-LiveScheduledAction $script:currentTask $new $register) -eq 'updated') 'Move updates the existing scheduled action'
Assert-That ((Test-LiveActionMatches $script:currentTask $new) -and $script:currentTask.Principal -eq 'original-owner' -and $script:currentTask.Triggers -eq 'original-trigger') 'Move preserves owner and triggers'
$settings=[pscustomobject]@{Root='C:\Fixture\new'}
$info=Get-LiveDeploymentInfo 'C:\Fixture\old' $settings $script:currentTask $new.Execute
Assert-That (-not $info.CheckoutMatchesConfiguration -and $info.ScheduleMatchesConfiguration) 'Duplicate checkout is detected even when schedule is correct'
$info=Get-LiveDeploymentInfo 'C:\Fixture\new' $settings ([pscustomobject]@{Actions=@($old)}) $new.Execute
Assert-That ($info.CheckoutMatchesConfiguration -and -not $info.ScheduleMatchesConfiguration) 'Stale scheduled path is detected'
$script:currentTask.State='Disabled';$rejected=$false
try { $null=Ensure-LiveScheduledAction $script:currentTask $new $register } catch { $rejected=$true }
Assert-That $rejected 'Explicitly disabled task remains disabled'
$script:currentTask=$null
$rejected=$false
try { $null=Ensure-LiveScheduledAction $null $new { throw 'Simulated registration denied' } } catch { $rejected=$true }
Assert-That ($rejected -and $null -eq $script:currentTask) 'Failed first registration does not continue'
Assert-That ((Ensure-LiveScheduledAction $null $new $register) -eq 'updated' -and $script:registers -eq 1) 'New setup registers and verifies exactly once'
# Source and built versions are deliberately independent of a running browser.
$packageVersion = Get-LiveWebPackageVersion $root
$manifestVersion = (Get-Content -LiteralPath (Join-Path $root 'web-extension\manifest.json') -Raw | ConvertFrom-Json).version
Assert-That ($packageVersion -ceq $manifestVersion -and -not [string]::IsNullOrWhiteSpace($packageVersion)) 'Package version matches the source manifest'
$versionFixture = Join-Path $env:TEMP ('ctp-version-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path (Join-Path $versionFixture 'web-extension') -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $versionFixture 'dist\web-extension') -Force | Out-Null
try {
    Set-Content -LiteralPath (Join-Path $versionFixture 'package.json') -Value '{"version":"9.8.7"}'
    Assert-That ((Get-LiveRootVersion $versionFixture) -ceq '9.8.7') 'Product version is read from root package.json'
    Set-Content -LiteralPath (Join-Path $versionFixture 'web-extension\manifest.json') -Value '{"version":"9.8.7"}'
    Set-Content -LiteralPath (Join-Path $versionFixture 'dist\web-extension\manifest.json') -Value '{"version":"9.8.6"}'
    Assert-That ((Get-LiveWebPackageVersion $versionFixture) -ceq '9.8.7') 'Source version is read dynamically'
    Assert-That ((Get-LiveWebPackageVersion $versionFixture -Built) -ceq '9.8.6') 'Built version is read independently'
    Set-Content -LiteralPath (Join-Path $versionFixture 'dist\web-extension\manifest.json') -Value '{'
    Assert-That ($null -eq (Get-LiveWebPackageVersion $versionFixture -Built)) 'Corrupt built manifest reports unknown'
    Set-Content -LiteralPath (Join-Path $versionFixture 'web-extension\manifest.json') -Value '{"version":"untrusted"}'
    Assert-That ($null -eq (Get-LiveWebPackageVersion $versionFixture)) 'Invalid version is not displayed'
} finally { Remove-Item -LiteralPath $versionFixture -Recurse -Force }
$expected=Get-LiveRootVersion $root
Assert-That ($expected -match '^\d+\.\d+\.\d+
Assert-That (Test-LiveRelayVersion ([pscustomobject]@{Version=$expected;NativeSession=$true}) $expected $true) 'Correct runtime version and mode match'
Assert-That (-not (Test-LiveRelayVersion ([pscustomobject]@{Version='0.4.2-experimental';NativeSession=$true}) $expected $true)) 'Old Relay does not pass simply because HTTP is healthy'
Assert-That (-not (Test-LiveRelayVersion ([pscustomobject]@{Version=$expected;NativeSession=$false}) $expected $true)) 'Unexpected Native mode fails readiness'
# The actual installer must verify the schedule before replacing files and before
# printing success. This source contract complements the mocked policy tests.
$installer=Get-Content -LiteralPath (Join-Path $root 'Install-AutoStart.ps1') -Raw
Assert-That ($installer.IndexOf('Ensure-LiveScheduledAction') -lt $installer.IndexOf('Stop-LiveManagedTask') -and $installer.IndexOf('Ensure-LiveScheduledAction') -lt $installer.IndexOf('Move-Item -LiteralPath $stagedLauncher')) 'Installer verifies schedule before stopping or replacing launcher'
Assert-That ($installer.IndexOf("Join-Path " + '$PSScriptRoot' + " 'Start-Live.ps1'") -lt $installer.IndexOf('Installation complete:')) 'Installer verifies started Relay before reporting success'
# Exercise the actual registration inspector against temporary files, never
# the real native host or registry. No credentials are necessary.
$fixtureHome = Join-Path $env:TEMP ('ctp-registration-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $fixtureHome | Out-Null
try {
    $id = 'a' * 32
    $otherId = 'b' * 32
    $manifestPath = Join-Path $fixtureHome 'native-host.json'
    $hostPath = Join-Path $fixtureHome 'TaskProgressNative.exe'
    $origin = 'chrome-extension://' + $id + '/'
    Set-Content -LiteralPath (Join-Path $fixtureHome 'native-origin.txt') -Value $origin
    Set-Content -LiteralPath $hostPath -Value 'fixture, not an executable'
    $definition = [ordered]@{name='com.taskprogress.live';type='stdio';path=$hostPath;allowed_origins=@($origin)}
    $definition | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $manifestPath
    $result = Get-LiveNativeRegistrationInfo $fixtureHome $manifestPath $id
    Assert-That ($result.EdgeCurrentUserRegistrationMatches -and $result.RequestedExtensionIdMatches -and $result.NativeOriginId -ceq $id) 'Matching Edge registration, active extension ID and host file'
    $result = Get-LiveNativeRegistrationInfo $fixtureHome $manifestPath $otherId
    Assert-That ($result.EdgeCurrentUserRegistrationMatches -and -not $result.RequestedExtensionIdMatches) 'Relocated extension ID mismatch is visible even with internally consistent registration'
    $result = Get-LiveNativeRegistrationInfo $fixtureHome (Join-Path $fixtureHome 'old-host.json') $id
    Assert-That (-not $result.EdgeCurrentUserRegistrationMatches) 'Wrong registry manifest path is rejected'
    $result = Get-LiveNativeRegistrationInfo $fixtureHome $null $id
    Assert-That (-not $result.EdgeCurrentUserRegistrationMatches) 'Absent current-user registration is reported'
    $definition.allowed_origins = @($origin, ('chrome-extension://' + $otherId + '/'))
    $definition | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $manifestPath
    Assert-That (-not (Get-LiveNativeRegistrationInfo $fixtureHome $manifestPath $id).EdgeNativeHostDefinitionMatches) 'Unexpected extra allowed origin is rejected'
    $definition.allowed_origins = @($origin)
    $definition | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $manifestPath
    Remove-Item -LiteralPath $hostPath
    Assert-That (-not (Get-LiveNativeRegistrationInfo $fixtureHome $manifestPath $id).EdgeCurrentUserRegistrationMatches) 'Missing native executable is reported'
    Set-Content -LiteralPath $manifestPath -Value '{'
    Assert-That (-not (Get-LiveNativeRegistrationInfo $fixtureHome $manifestPath $id).EdgeNativeHostDefinitionMatches) 'Corrupt manifest fails closed'
    Set-Content -LiteralPath (Join-Path $fixtureHome 'native-origin.txt') -Value 'invalid'
    Assert-That ($null -eq (Get-LiveNativeRegistrationInfo $fixtureHome $manifestPath $id).NativeOriginId) 'Invalid origin is not emitted as an ID'
} finally { Remove-Item -LiteralPath $fixtureHome -Recurse -Force }
$restart = Get-Content -LiteralPath (Join-Path $root 'Restart-Live.ps1') -Raw
Assert-That ($restart.IndexOf('Assert-LiveDeployment') -lt $restart.IndexOf("'Stop-Live.ps1'") -and $restart.IndexOf("'Stop-Live.ps1'") -lt $restart.IndexOf("'Start-Live.ps1'") -and $restart.IndexOf("'Stop-Live.ps1'") -ge 0) 'Restart validates installation before stopping, and stops before starting'
$nativeInstaller = Get-Content -LiteralPath (Join-Path $root 'Enable-NativeSession.ps1') -Raw
Assert-That ($nativeInstaller.Contains('Get-LiveEdgeRegistrationInfo') -and $nativeInstaller.Contains('click Balanced or Detailed') -and -not $nativeInstaller.Contains('click Connect local Native Session')) 'Installer verifies registration and uses current one-click UI instructions'
Write-Host "Passed $script:passed assertions. No actual task or credentials changed."
 -and $expected -ceq $manifestVersion) 'Root product and browser source versions align'
Assert-That (Test-LiveRelayVersion ([pscustomobject]@{Version=$expected;NativeSession=$true}) $expected $true) 'Correct runtime version and mode match'
Assert-That (-not (Test-LiveRelayVersion ([pscustomobject]@{Version='0.4.2-experimental';NativeSession=$true}) $expected $true)) 'Old Relay does not pass simply because HTTP is healthy'
Assert-That (-not (Test-LiveRelayVersion ([pscustomobject]@{Version=$expected;NativeSession=$false}) $expected $true)) 'Unexpected Native mode fails readiness'
# The actual installer must verify the schedule before replacing files and before
# printing success. This source contract complements the mocked policy tests.
$installer=Get-Content -LiteralPath (Join-Path $root 'Install-AutoStart.ps1') -Raw
Assert-That ($installer.IndexOf('Ensure-LiveScheduledAction') -lt $installer.IndexOf('Stop-LiveManagedTask') -and $installer.IndexOf('Ensure-LiveScheduledAction') -lt $installer.IndexOf('Move-Item -LiteralPath $stagedLauncher')) 'Installer verifies schedule before stopping or replacing launcher'
Assert-That ($installer.IndexOf("Join-Path " + '$PSScriptRoot' + " 'Start-Live.ps1'") -lt $installer.IndexOf('Installation complete:')) 'Installer verifies started Relay before reporting success'
# Exercise the actual registration inspector against temporary files, never
# the real native host or registry. No credentials are necessary.
$fixtureHome = Join-Path $env:TEMP ('ctp-registration-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $fixtureHome | Out-Null
try {
    $id = 'a' * 32
    $otherId = 'b' * 32
    $manifestPath = Join-Path $fixtureHome 'native-host.json'
    $hostPath = Join-Path $fixtureHome 'TaskProgressNative.exe'
    $origin = 'chrome-extension://' + $id + '/'
    Set-Content -LiteralPath (Join-Path $fixtureHome 'native-origin.txt') -Value $origin
    Set-Content -LiteralPath $hostPath -Value 'fixture, not an executable'
    $definition = [ordered]@{name='com.taskprogress.live';type='stdio';path=$hostPath;allowed_origins=@($origin)}
    $definition | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $manifestPath
    $result = Get-LiveNativeRegistrationInfo $fixtureHome $manifestPath $id
    Assert-That ($result.EdgeCurrentUserRegistrationMatches -and $result.RequestedExtensionIdMatches -and $result.NativeOriginId -ceq $id) 'Matching Edge registration, active extension ID and host file'
    $result = Get-LiveNativeRegistrationInfo $fixtureHome $manifestPath $otherId
    Assert-That ($result.EdgeCurrentUserRegistrationMatches -and -not $result.RequestedExtensionIdMatches) 'Relocated extension ID mismatch is visible even with internally consistent registration'
    $result = Get-LiveNativeRegistrationInfo $fixtureHome (Join-Path $fixtureHome 'old-host.json') $id
    Assert-That (-not $result.EdgeCurrentUserRegistrationMatches) 'Wrong registry manifest path is rejected'
    $result = Get-LiveNativeRegistrationInfo $fixtureHome $null $id
    Assert-That (-not $result.EdgeCurrentUserRegistrationMatches) 'Absent current-user registration is reported'
    $definition.allowed_origins = @($origin, ('chrome-extension://' + $otherId + '/'))
    $definition | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $manifestPath
    Assert-That (-not (Get-LiveNativeRegistrationInfo $fixtureHome $manifestPath $id).EdgeNativeHostDefinitionMatches) 'Unexpected extra allowed origin is rejected'
    $definition.allowed_origins = @($origin)
    $definition | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $manifestPath
    Remove-Item -LiteralPath $hostPath
    Assert-That (-not (Get-LiveNativeRegistrationInfo $fixtureHome $manifestPath $id).EdgeCurrentUserRegistrationMatches) 'Missing native executable is reported'
    Set-Content -LiteralPath $manifestPath -Value '{'
    Assert-That (-not (Get-LiveNativeRegistrationInfo $fixtureHome $manifestPath $id).EdgeNativeHostDefinitionMatches) 'Corrupt manifest fails closed'
    Set-Content -LiteralPath (Join-Path $fixtureHome 'native-origin.txt') -Value 'invalid'
    Assert-That ($null -eq (Get-LiveNativeRegistrationInfo $fixtureHome $manifestPath $id).NativeOriginId) 'Invalid origin is not emitted as an ID'
} finally { Remove-Item -LiteralPath $fixtureHome -Recurse -Force }
$restart = Get-Content -LiteralPath (Join-Path $root 'Restart-Live.ps1') -Raw
Assert-That ($restart.IndexOf('Assert-LiveDeployment') -lt $restart.IndexOf("'Stop-Live.ps1'") -and $restart.IndexOf("'Stop-Live.ps1'") -lt $restart.IndexOf("'Start-Live.ps1'") -and $restart.IndexOf("'Stop-Live.ps1'") -ge 0) 'Restart validates installation before stopping, and stops before starting'
$nativeInstaller = Get-Content -LiteralPath (Join-Path $root 'Enable-NativeSession.ps1') -Raw
Assert-That ($nativeInstaller.Contains('Get-LiveEdgeRegistrationInfo') -and $nativeInstaller.Contains('click Balanced or Detailed') -and -not $nativeInstaller.Contains('click Connect local Native Session')) 'Installer verifies registration and uses current one-click UI instructions'
Write-Host "Passed $script:passed assertions. No actual task or credentials changed."
