# Edge maintenance and single-checkout follow-up — 2026-12-03

## Observed live evidence
- v0.4.12 was installed; the user observed two checkout copies at the same extension version. The Relay startup configuration pointed to the E: checkout. The existing Edge/Chrome current-user registry entries pointed to one native host executable; this did not prove successful browser launch.
- Before relocation, actual popup diagnostics showed a saved but disabled global configuration, Native disabled and no credential. After loading from the new directory, diagnostics showed no saved settings, no credential and unsupported-route/content-script-unreachable on the settings-page path. Browser permissions alone did not establish successful activation.
- The user subsequently reported local health: v0.4.10-experimental, Native Session true, recovery ready. A real ChatGPT test issued four successful MCP reports without an additional link request and verified the repository version and previous Chromium acceptance record. Browser task-row rendering was not explicitly confirmed in the chat; do not claim end-to-end Edge acceptance or that duplicate directories were the sole cause.

## Maintenance changes
- One new command, Restart-Live.ps1, validates the installed checkout and delegates to the already verified stop/start sequence. Update-Live uses the same path.
- Check-Connection.ps1 accepts an optional public extension ID and verifies current-user Edge registration, expected manifest contents, origin and existence of the host executable. No credentials are read or emitted. It does not claim that all Windows registry views, machine policies or browser launch behavior are verified.
- Enable-NativeSession verifies Edge registration read-back and uses the v0.4.12 one-click completion instructions.
- The extension and Relay implementations and versions are unchanged. Neither automatic deletion of a duplicate checkout nor migration of browser storage is attempted.
- New Windows fixture tests use temporary dummy files and no real registry writes or credentials. Release status is recorded by the deployment-regression workflow.

## Existing acceptance evidence
[Final v0.4.12 sandbox gate](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47088871822): 150 Node tests and 107 named Chromium checks, with an isolated Linux host and synthetic ChatGPT. Live Edge, Windows permission dialogs and actual hosted ChatGPT remain distinct from the sandbox. The user's latest MCP responses are a reporting-path check, not a rendered-panel proof.

## Verified Windows CI

[Deployment regression run 47093868198](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47093868198) passed on exact source commit `d235d386d974b7e775c6757d0b8cbeeb1331c160`: **36/36** Windows PowerShell parser/deployment assertions and **5/5** Relay diagnostic tests. This includes the wrong extension ID despite a valid manifest, absent/stale registration, extra allowed origin, missing executable, corrupt manifest, invalid origin, restart order and current one-click installer instructions. An initial run failed on a PowerShell `$HOME` automatic-variable name collision; the corrected source passed. The Windows checks use temporary fixture files and mocked task commands, not the user's installed service or real browser. No extension or Relay code changed, and the prior full Chromium/Node acceptance remains historical rather than a new run in this maintenance update.
