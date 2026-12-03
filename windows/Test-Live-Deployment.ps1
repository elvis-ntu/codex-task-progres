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
foreach ($file in @('Install-AutoStart.ps1','Start-Live.ps1','Stop-Live.ps1','Check-Connection.ps1','Update-Live.ps1','windows\Live-Core.ps1','windows\Live-Deployment.ps1')) {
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
$expected=Get-LiveRootVersion $root
Assert-That ($expected -match '^\d+\.\d+\.\d+(?:-experimental)?$') 'Expected version extracted from real checkout'
Assert-That (Test-LiveRelayVersion ([pscustomobject]@{Version=$expected;NativeSession=$true}) $expected $true) 'Correct runtime version and mode match'
Assert-That (-not (Test-LiveRelayVersion ([pscustomobject]@{Version='0.4.2-experimental';NativeSession=$true}) $expected $true)) 'Old Relay does not pass simply because HTTP is healthy'
Assert-That (-not (Test-LiveRelayVersion ([pscustomobject]@{Version=$expected;NativeSession=$false}) $expected $true)) 'Unexpected Native mode fails readiness'
# The actual installer must verify the schedule before replacing files and before
# printing success. This source contract complements the mocked policy tests.
$installer=Get-Content -LiteralPath (Join-Path $root 'Install-AutoStart.ps1') -Raw
Assert-That ($installer.IndexOf('Ensure-LiveScheduledAction') -lt $installer.IndexOf('Stop-LiveManagedTask') -and $installer.IndexOf('Ensure-LiveScheduledAction') -lt $installer.IndexOf('Move-Item -LiteralPath $stagedLauncher')) 'Installer verifies schedule before stopping or replacing launcher'
Assert-That ($installer.IndexOf("Join-Path " + '$PSScriptRoot' + " 'Start-Live.ps1'") -lt $installer.IndexOf('Installation complete:')) 'Installer verifies started Relay before reporting success'
Write-Host "Passed $script:passed assertions. No actual task or credentials changed."
