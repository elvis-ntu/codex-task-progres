# ChatGPT Web Chat — Frequently asked questions

**Home installation incident (2026-12-04):** If local Relay/Tunnel Ready is healthy but MCP returns 429, verify the selected app's tunnel and workspace instead of reinstalling. The new home MCP successfully reported; the previous 429 cause remains unconfirmed. [Incident evidence and product roadmap](installation-productization.en.md).

[Product overview](../README.md) · [繁體中文](web-chat-faq.zh-TW.md) · [Complete installation](web-persistent-progress.en.md)

**Applies to:** Windows + Chrome/Edge, Native Session preview myGPT Task Progress Bar v0.4.17 (all project-owned components). For the previous pairing workflow, see the [historical v0.3.7 guide](https://github.com/elvis-ntu/codex-task-progres/blob/03f4a20457d2d2a5e74b67d963eccfeec94b5936/docs/web-persistent-progress.en.md).

## One-time setup, everyday use

### Q: Must I paste setup instructions or a channel key into every new chat?

No. After one-time Native Session installation and permission setup, make an ordinary request. When the loaded Task Progress Live MCP reports milestones, the relay creates a session; the browser claims the connection offer and reads that conversation's task data. No setup text or credential needs to be pasted into the chat.

Follow the [installation guide](web-persistent-progress.en.md) to configure your own Windows relay, Secure MCP Tunnel, custom MCP app and local Native Session. Native Session supports local Balanced and Detailed; Eco displays local timing and retains authorization.

**Switch reporting modes:** Click **Off**, **Eco**, **Balanced**, or **Detailed** in the extension. The selected mode is saved immediately by the background worker; there is no Save button. Native authorization and the reader identity are retained while switching modes or pausing. A previously disabled local installation uses Native by default on selecting Balanced or Detailed. An already enabled legacy installation retains its transport; choose Native under Advanced settings to migrate. Only if browser permissions are missing will the extension open its stable settings page for explicit permission approval. Advanced and diagnostics are collapsed by default. Detailed needs Relay v0.4.10-experimental or newer. Existing per-chat overrides take precedence. [One-click settings](quick-settings.md).

### Q: Must I select Task Progress Live with @ every time?

A real Edge test on December 2, 2026 successfully paired a fresh conversation in a new window without pasting a key or setup text. Three task rows, elapsed times and 100% completion appeared.

However, ChatGPT and workspace policy control app availability and whether a model invokes an MCP tool in a turn. If a complex request shows only the timer, check that Task Progress Live is available and use @ to select it when required. The extension does not select apps, submit messages or inject hidden prompts. Automatic reporting on every chat, turn or account is not guaranteed.

### Q: How can I test it?

Start a regular new chat and ask to test task progress, or request three verifiable steps and ask the AI to carry them out. Look for `myGPT Task Progress Bar link v2: connected`, milestone rows, actual updates and a terminal result. Simple answers in Balanced mode do not need additional reports.

**Observed acceptance, December 2, 2026:** a real new window and new conversation showed three completed rows, individual durations and `Turn ended · 3/3 tasks complete · 100%` (11 seconds on the panel). This is one end-to-end success, not proof of all subsequent turns, parallel chats, browser versions or reboot scenarios.

## Understand the panel

### Q: Where should progress appear?

| Surface | Expected location |
| --- | --- |
| Codex CLI | Terminal statusline |
| Windows Codex Desktop | Movable companion panel, typically placed at the right of the Codex window; not a native sidebar |
| ChatGPT Web (Edge/Chrome) | Directly above the message composer; no browser right sidebar required |
| Windows tray | Service health and controls, not task completion |

[Actual Web Chat acceptance capture](product/web-native-20261202.en.svg) · [Original capture](product/web-native-20261202.zh-TW.webp)


| Display | Meaning |
| --- | --- |
| Working · no task report yet (v0.4.13, Balanced/Detailed) | Host activity observed, but no usable task report for this turn; not proof of an outage or tool omission. No invented percentage. |
| Working, timer and moving bar only | Eco or timer-only observation; percentage unknown |
| Task row with a green check | Completion has been reported |
| Amber activity bar, — | In progress without a verified total; no invented percentage |
| 50% tasks | Half the task rows completed, not half the time or workload |
| Turn ended | Terminal report received; unfinished rows should remain unfinished |
| Interrupted | Reported or locally observed interruption, not fabricated completion |
| Paired · waiting for MCP report | Local setup exists, but no current report has been obtained |
| No progress report | No usable report for this turn |
| Connection lost · last report | No usable live snapshot (request failure or missing snapshot); retained data is not current progress |

### Q: Why do I see only Working and no task rows?

Distinguish tool invocation, handshake and task retrieval. Image generation or other tool-only work may not issue a new MCP report; simple questions may legitimately omit it. An MCP response of OK is not proof that the browser received the data. Check the connection indicator and panel diagnostics.

### Q: Why does Detailed still look like Balanced?

Detailed changes the reporting cadence, not the source of truth. The panel can show a count and partial percentage only when the model sends verified `count: { done, total }` data. For example, verifying 2 of 3 files should show `2/3` and `66%`; a task without a known total must remain indeterminate. The v0.4.13 preview makes the count field and meaningful checkpoint updates explicit in Native Session MCP guidance and widens the metric columns so `100%` and typical counts are readable. A model can still omit the count; the extension cannot invent it or guarantee model compliance. The data schema remains a flat task list with optional counts, not a nested subtask tree. More frequent reporting can increase token usage. Updating the extension alone does not update the running Relay or cached ChatGPT MCP tool definitions; restart the Relay and refresh the tools to load revised reporting guidance.

Focused checks: `node --test detailed-reporting.test.mjs` and, with Python Playwright and Chromium installed, `python tests/detailed-metric-layout.py` (optionally set `CTP_BROWSER_PATH` to a Chromium executable). These are local fixtures, not live ChatGPT acceptance.

### Q: Why do task rows disappear after approving a GitHub or another tool action?

A confirmed lifecycle defect can occur when the host Stop control disappears for longer than the 2.5-second idle grace and then returns. The old lifecycle retired the still-active MCP turn ID, so later valid reports could be ignored. The v0.4.13 preview retains the last confirmed rows with `Activity resumed · last confirmed report` until verified task content changes or a terminal report arrives. A genuinely new send or a different MCP turn ID still retires the old rows. Polling clocks alone never prove new progress. This fixes the reproduced lifecycle fixture, not yet the live host's approval UI. If the issue persists, capture diagnostics before and after approval (no keys), including report status, report task count and panel task count. A real Edge approval/resume test remains required.

### Q: Why does the next request still show the previous 100%?

That is stale data, not completion of the current request. v0.4.5 fixes one reproduced lifecycle defect where a terminal report received while the host was idle left a local observation open. After a newly observed send/host turn, old tasks should be retired; an unreported turn should show only activity. If the issue recurs, capture both turns and sanitized diagnostics. Real multi-turn acceptance remains necessary.

### Q: Why do Edge and the popup show different versions, and why is there no tray version?

**v0.4.17 naming candidate (2026-12-04):** unify project-owned display names as myGPT Task Progress Bar and advance all release metadata together. Installation IDs, MCP tool names, browser identity, scheduled task and credentials remain unchanged. Platform-managed app names remain separate; confirm brand compliance before public release.

**v0.4.16 preview (2026-12-04):** Task Progress uses a single product release version for the Codex CLI plugin/MCP, Desktop companion panel, Windows supervisor, Relay and Web extension. Root `package.json` is the version authority; build and package tests reject drift. Diagnostics identify mismatched or unverified running components. MCP protocol dates, minimum compatibility versions, the third-party Tunnel Client and platform-managed ChatGPT app metadata are not Task Progress product versions and remain independent. Preserve install paths, browser ID, keys and pairing. This is not completion of the unified installer or live Windows acceptance.

**v0.4.14 preview (2026-12-03):** the browser popup reads its actual loaded manifest version instead of a hardcoded label. The Windows tray shows the supervisor package version captured at startup and the live Relay version from its health endpoint. `Check-Connection.ps1` compares the source and built web-package versions; this does not prove which package Edge has loaded. The Relay protocol version remains v0.4.10-experimental. Update the same registered checkout while idle, then Reload the existing extension and refresh ChatGPT. No MCP schema or reporting policy changed in this maintenance update. Focused popup initialization tests passed; Windows and installed-browser acceptance are separate.

## Troubleshoot a connection

### Q: The relay is healthy. Why is there no panel data?

Open the extension popup from the active ChatGPT conversation, select **Refresh diagnostics**, then **Copy diagnostics (no keys)**. Do not diagnose a conversation from the extensions management or DevTools tab.

| Diagnostic | Action |
| --- | --- |
| `healthHttp: 200`, `nativeRelay: true` | Local relay reachable with Native Session enabled; not proof of a cloud connection |
| `native: false` | Native browser setup is not enabled; follow one-time local connection instructions |
| `native: true`, `nativeRelay: true`, `report: null` | Setup exists, no snapshot; check MCP invocation and handshake |
| `content-script-unreachable`, `no-message-receiver` | Use the right ChatGPT tab; reload the existing extension, refresh the page and check site access |
| `frame-not-assistant` or `connector-*-mismatch` | Source validation rejected the offer; update the compatibility build and report diagnostics, do not disable validation |
| `frame-stale-route` | Retained iframe rejected after navigation; refresh the current conversation |
| `claim-rejected`, HTTP 401/403 | Inspect local authorization and setup without revealing credentials |
| `accepted` with a snapshot but no rows | Inspect current tab, panel task count and turn status |
| No `healthHttp` response | Inspect Windows relay and tunnel first |

### Q: Why does the connection indicator stay on waiting for browser?

`result received (metadata); waiting for browser` means the widget obtained the offer but browser acknowledgment is missing. v0.4.4 fixed source validation for the observed nested Edge Connector Sandbox. Check that the extension is current, refresh ChatGPT and inspect `nativeTrace.stage`. If an old widget says `Connecting Task Progress...`, check the relay version too. Never remove origin or conversation isolation checks to make the handshake pass.

### Q: How do I verify local relay health?

In the existing installation directory, run PowerShell:

```powershell
.\Check-Connection.ps1
Invoke-RestMethod http://127.0.0.1:8789/health -TimeoutSec 3 | Format-List
```

Expect `ok: True`, `version: 0.4.17`, `nativeSession: True`. Scheduled startup is asynchronous; recheck health after starting the service rather than reinstalling after the first failed request.

### Q: After restarting Windows, the tray says ready but Connection diagnostics says False. What should I do?

The tray indicator and diagnostics may sample readiness at different times; the cause of a discrepancy has not yet been verified. In the later December 2 reboot check, `Relay=True` and `AutoStart=True`, while diagnostics showed `TunnelHealth=False`, `TunnelReady=False`, and MCP session not verified; the tray menu displayed relay/tunnel ready. The new ChatGPT conversation accepted initialization, updates and terminal MCP reports, but the browser panel itself was not confirmed. Do not count this as an end-to-end pass.

1. Reopen **Connection diagnostics** after login startup has settled; check Relay, TunnelHealth, TunnelReady and AutoStart.
2. If the tunnel remains unhealthy, inspect **Open log folder** and, when idle, use **Restart managed services**. Do not kill unrelated processes or enter keys again by default.
3. Open a fresh ChatGPT window and conversation. Request a real multi-step task. Check for `connected`, live task updates **above the composer**, and the terminal panel. If the MCP returns OK but no panel appears, collect sanitized popup diagnostics and a screenshot of the composer. The Edge right sidebar is not a criterion.

### Q: Is an inactive extension service worker an error?

Not necessarily. Manifest V3 workers suspend when idle. Use the popup diagnostics first. For advanced debugging, open the service worker console from edge://extensions/ or chrome://extensions/. The ChatGPT page console is a different context and cannot directly call extension-only chrome.tabs APIs.

## Updating, security and support

### Q: How do I update? Why are the versions different?

**Windows managed Web Chat installation:** use the checkout that Windows actually starts, not a second copy. Run the following while idle. First inspect local changes and preserve them if necessary. The initial pull obtains the updater; after that, run the updater directly.

```powershell
$root = (Get-Content "$env:LOCALAPPDATA\CodexTaskProgressLive\settings.json" -Raw | ConvertFrom-Json).Root
Set-Location -LiteralPath $root
git status --short
# Proceed only after local edits have been preserved.
git pull --ff-only
if ($LASTEXITCODE -eq 0) { .\Update-Live.ps1 }
```

The updater checks the registered startup path, branch, clean worktree, Git update, dependencies, recovery tests, diagnostic tests, extension build and the running Relay version. It stops on failures without automatically stashing local work or re-registering the task. **Do not re-enter keys or remove the existing extension for a routine update.** Reload the same installed unpacked extension (v0.4.17), refresh ChatGPT and run .\Check-Connection.ps1. CheckoutMatchesConfiguration, ScheduleMatchesConfiguration and RelayVersionMatches should be True. All project-owned components use v0.4.17. This script is for the registered Git checkout only, not a separate checkout beside a ZIP installation.

For an intentional move to a different checkout, run .\Install-AutoStart.ps1 from the new root while idle. Existing valid credentials and recovery state are reused. If Task Scheduler denies access (0x80070005), use authorized elevation under the same Windows account; if policy forbids this, contact the administrator. Do not delete the task or bypass permissions.

### Q: What do the new icons mean?

The blue clock and progress bar identify myGPT Task Progress Bar. v0.4.7 reduces transparent padding and enlarges the artwork for both the browser toolbar and Windows tray. Windows and the browser still control the actual icon slot size. The browser uses transparent rounded PNGs; Windows uses matching multi-resolution ICOs. Green means local relay and tunnel ready; amber means starting, waiting or a connection problem. The dot is not the AI's task completion rate or proof of an MCP handshake.

### Q: Does it use extra tokens or send my credentials to the maintainer?

Local timing, drawing and polling do not invoke an AI. Balanced milestone reports add tool usage. Actual tokens depend on model and task; JSON byte estimates are not billing measurements. [Reporting benchmark](token-efficiency.en.md).

The local installation credential is protected by Windows DPAPI and passed to the authorized extension through Native Messaging. You control your own Tunnel runtime key. Never share keys, tickets or sensitive logs in chats or issues. Reported task names travel through your own relay, whose snapshots are temporary.

### Q: What still needs verification?

A fresh conversation has succeeded in one real Edge environment. Reboot acceptance remains incomplete: successful tool responses alone do not verify the browser panel. Consecutive turns, parallel-chat isolation, cancellation, image generation with no MCP report, relay restart, Chrome and different accounts still need real acceptance. Native Session is a preview, not a documented OpenAI cross-host pairing guarantee.

For issues, include extension and relay versions, new or subsequent turn, connection indicator, panel screenshot and sanitized diagnostics. Redact sensitive task names. [GitHub Issues](https://github.com/elvis-ntu/codex-task-progres/issues).

### Q: How do I verify reboot recovery?

**Relay v0.4.8-experimental (December 3, 2026):** fixes a reproducible loss of Native Session reader bindings on relay restart. Existing managed Windows installations automatically save authenticated encrypted binding digests under `%LOCALAPPDATA%\CodexTaskProgressLive\native-bindings.v1` using the existing installation key. Update the same checkout and restart managed services while idle. The first successful native handshake after this update creates the recovery file; subsequent restarts can restore an unexpired matching session. New or rotated sessions require a fresh authorized claim, and active bindings or different owners cannot be replaced. No task rows, prompts, raw identifiers or claim tickets are saved. At this historical Relay release, the browser extension was v0.4.7. Focused Node/loopback tests passed; full Windows/Edge reboot acceptance remains pending.

Run `Invoke-RestMethod http://127.0.0.1:8789/health -TimeoutSec 3 | Format-List`. `nativeRecovery: empty` means no file yet; `ready` means the file was loaded or written successfully, not that a particular chat is linked. `read-error` or `write-error` means local recovery failed; `memory-only` means no recovery path is configured. First verify a real multi-step report, then restart the managed services and repeat in the same chat, followed by a fresh chat and an actual Windows reboot. Do not share the recovery file or credentials. Host app availability, iframe delivery and parallel-chat end-to-end acceptance remain outside the automated tests.


**Relay v0.4.9-experimental (2026-12-03):** additional sandbox-tested recovery fixes. A missing in-memory baseline after a mid-turn relay crash now returns actionable RECOVERY_REQUIRED instructions; the reporter must resend the full verified plan with the same turn ID and sequence zero. Unacknowledged offers permit a new link request on a later report after 90 seconds; a terminal report also requests linking if no offer is active. No task content is saved to disk. Update the existing checkout and restart managed services when idle; refresh the MCP tool definition if needed. At this historical Relay release, the browser extension was v0.4.7. See [sandbox verification](sandbox-recovery-verification.md) for actual test commands and limitations.

**Acceptance:** On December 2 a real new Edge conversation showed 3/3 and 100%. On December 3, v0.4.9 saved a verified binding before reboot; after the reported Windows reboot, all four same-conversation MCP reports returned OK without another connect call. This supports automatic link/report recovery in that environment. The post-reboot panel rendering and a fresh conversation after reboot remain unverified. Native Session remains a preview; the Windows desktop panel is not an official native sidebar. [Windows deployment and recovery evidence](windows-deployment-verification.md).

**Installed Chromium acceptance:** extension v0.4.10 packages its service-worker module graph under a content-addressed filename; Relay remains v0.4.10-experimental. Both the original v0.4.9 and v0.4.10 candidate passed the real installed-browser scenario when Chrome's extension manager explicitly reloaded the package before reloading the chat page. This is prevention of stale worker code, not proof that stale code was the sole cause of the earlier user's failure. The new browser acceptance suite uses actual popup actions, real Native Messaging (Linux fixture host), production MCP HTTP relay and widget, and a synthetic ChatGPT page. See [browser acceptance evidence](installed-browser-verification.md).

**Settings recovery (introduced in v0.4.11):** An enabled Native Session with a missing/rejected credential can recover through the previously authorized local host when the original reader identity and permissions remain intact; automatic recovery does not overwrite saved settings. For a previously disabled local profile, select Balanced or Detailed; an enabled legacy profile can explicitly select Native under Advanced settings. Per-chat overrides and opt-outs are respected. The panel identifies pairing failures. The current Relay uses the unified product version. [Verification evidence](native-settings-recovery-verification.md).

### Q: Why does Edge use chrome-extension:// for Native Messaging?

Edge is Chromium-based and uses `chrome-extension://<ID>/` for the extension origin, not `edge-extension://`. Google Chrome is not required. Edge's current-user registration is `HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\com.taskprogress.live`.

### Q: How do I consolidate duplicate checkouts?

Use Details in `edge://extensions/` to verify the active extension's actual path and ID; use `Check-Connection.ps1` to verify the Windows checkout. Identical version numbers do not prove identical installation paths. Follow the [installation guide](web-persistent-progress.en.md) to disable the old extension, load the new directory, register the active ID and verify a new conversation. Check CLI/desktop references and preserve uncommitted work before removing the old copy. Keep `%LOCALAPPDATA%\CodexTaskProgressLive` for the native host and authorization data.

### Q: Why is the mode still Off after allowing browser access?

In v0.4.12 a mode click is saved automatically; there is no extra Save action. Permission approval only permits access. The native host must return a credential, Relay validation must succeed, and storage must commit. `globalSaved: false` or `globalEnabled: false` means activation did not complete. `native: false` and `hasNativeCredential: false` do not establish a Native Session. If the local host is unavailable, check the active extension ID and Windows registration first.

### Q: How do I verify the registered Native Host ID?

Copy the complete public ID from Edge's extension manager, not a secret. [Illustrated guide](web-persistent-progress.en.md#3-enable-native-session-once). From the registered Relay checkout:

```powershell
$id = Read-Host 'Paste the active Edge extension ID'
.\Check-Connection.ps1 -ExtensionId $id
```

Expect `RequestedExtensionIdMatches` and `EdgeCurrentUserRegistrationMatches` to be True. These check the current-user Edge registry, manifest and host-file presence only; they do not establish successful host launch or cover all machine policies and registry precedence. If the ID differs, run `Enable-NativeSession.cmd` from the registered checkout with the active ID; authorized elevation under the same Windows account may be required. Never paste a key.

### Q: Why do diagnostics say unsupported-route or no-message-receiver?

The extension's own settings page or browser manager is not a ChatGPT conversation. Return to a real, existing `chatgpt.com` conversation, refresh, and open the toolbar popup. If the content script remains unreachable on the correct tab, check Reload, site access permissions and the active extension path.

### Q: How do I restart only the Windows background services?

**Restart managed services only:** From the registered checkout while idle, run `.\Restart-Live.ps1`. It validates the installation, waits for managed services to stop, then verifies the expected Relay on startup. No source update, task re-registration or credential changes. Refresh the ChatGPT tab in Edge afterward.

```powershell
.\Restart-Live.ps1
.\Check-Connection.ps1
```

`nativeSession: True` and `nativeRecovery: ready` show local Relay activation and recovery-file state, not browser pairing. Ask for a real progress test and verify the task rows and percentage above the composer. MCP `OK` alone is not a rendered-panel acceptance.
