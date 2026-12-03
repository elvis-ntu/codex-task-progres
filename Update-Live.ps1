# Update an existing managed Git installation while idle. No task registration,
# credential changes, forced Git operations or automatic stash/pop.
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows\Live-Core.ps1')
$null = Assert-LiveDeployment $PSScriptRoot
Push-Location $PSScriptRoot
try {
    $branch = & git branch --show-current
    if ($LASTEXITCODE -ne 0 -or $branch -cne 'main') { throw 'Run this from the installed main Git checkout.' }
    $changes = & git status --porcelain
    if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect Git status.' }
    if ($changes) { throw 'Local changes exist. Preserve them in a commit or stash before updating; nothing was overwritten.' }
    & git pull --ff-only
    if ($LASTEXITCODE -ne 0) { throw 'Git update failed; later steps were not run.' }
    $head = & git rev-parse HEAD
    if ($LASTEXITCODE -ne 0) { throw 'Cannot determine checkout commit.' }
    $upstream = & git rev-parse '@{upstream}'
    if ($LASTEXITCODE -ne 0 -or $head -cne $upstream) { throw 'Checkout does not exactly match its upstream; no services were restarted.' }
    & npm.cmd ci
    if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
    & npm.cmd run test:recovery
    if ($LASTEXITCODE -ne 0) { throw 'Recovery regression tests failed; services were not restarted.' }
    & node --test web-extension/relay-health.test.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Relay diagnostic tests failed; services were not restarted.' }
    & npm.cmd run build:web-extension
    if ($LASTEXITCODE -ne 0) { throw 'Extension build failed; services were not restarted.' }
    & (Join-Path $PSScriptRoot 'Stop-Live.ps1')
    & (Join-Path $PSScriptRoot 'Start-Live.ps1')
    Write-Host 'Update verified locally. Reload the SAME installed browser extension and refresh ChatGPT.'
} finally { Pop-Location }
