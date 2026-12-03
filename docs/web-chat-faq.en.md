# ChatGPT Web Chat — Frequently asked questions

[Product overview](../README.md) · [繁體中文](web-chat-faq.zh-TW.md) · [Complete installation](web-persistent-progress.en.md)

**Applies to:** Windows + Chrome/Edge, Native Session preview extension v0.4.8, relay v0.4.9-experimental. For the previous pairing workflow, see the [historical v0.3.7 guide](https://github.com/elvis-ntu/codex-task-progres/blob/03f4a20457d2d2a5e74b67d963eccfeec94b5936/docs/web-persistent-progress.en.md).

## One-time setup, everyday use

### Q: Must I paste setup instructions or a channel key into every new chat?

No. After one-time Native Session installation and permission setup, make an ordinary request. When the loaded Task Progress Live MCP reports milestones, the relay creates a session; the browser claims the connection offer and reads that conversation's task data. No setup text or credential needs to be pasted into the chat.

Follow the [installation guide](web-persistent-progress.en.md) to configure your own Windows relay, Secure MCP Tunnel, custom MCP app and local Native Session. Native Session currently supports local Balanced mode only; Eco is timer-only and Detailed uses the legacy reporting workflow.

### Q: Must I select Task Progress Live with @ every time?

A real Edge test on December 2, 2026 successfully paired a fresh conversation in a new window without pasting a key or setup text. Three task rows, elapsed times and 100% completion appeared.

However, ChatGPT and workspace policy control app availability and whether a model invokes an MCP tool in a turn. If a complex request shows only the timer, check that Task Progress Live is available and use @ to select it when required. The extension does not select apps, submit messages or inject hidden prompts. Automatic reporting on every chat, turn or account is not guaranteed.

### Q: How can I test it?

Start a regular new chat and ask to test task progress, or request three verifiable steps and ask the AI to carry them out. Look for `Task Progress link v2: connected`, milestone rows, actual updates and a terminal result. Simple answers in Balanced mode do not need additional reports.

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
| Working, timer and moving bar only | Host activity observed, but no current MCP task data; percentage unknown |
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

### Q: Why does the next request still show the previous 100%?

That is stale data, not completion of the current request. v0.4.5 fixes one reproduced lifecycle defect where a terminal report received while the host was idle left a local observation open. After a newly observed send/host turn, old tasks should be retired; an unreported turn should show only activity. If the issue recurs, capture both turns and sanitized diagnostics. Real multi-turn acceptance remains necessary.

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

Expect `ok: True`, `version: 0.4.9-experimental`, `nativeSession: True`. Scheduled startup is asynchronous; recheck health after starting the service rather than reinstalling after the first failed request.

### Q: After restarting Windows, the tray says ready but Connection diagnostics says False. What should I do?

The tray indicator and diagnostics may sample readiness at different times; the cause of a discrepancy has not yet been verified. In the later December 2 reboot check, `Relay=True` and `AutoStart=True`, while diagnostics showed `TunnelHealth=False`, `TunnelReady=False`, and MCP session not verified; the tray menu displayed relay/tunnel ready. The new ChatGPT conversation accepted initialization, updates and terminal MCP reports, but the browser panel itself was not confirmed. Do not count this as an end-to-end pass.

1. Reopen **Connection diagnostics** after login startup has settled; check Relay, TunnelHealth, TunnelReady and AutoStart.
2. If the tunnel remains unhealthy, inspect **Open log folder** and, when idle, use **Restart managed services**. Do not kill unrelated processes or enter keys again by default.
3. Open a fresh ChatGPT window and conversation. Request a real multi-step task. Check for `connected`, live task updates **above the composer**, and the terminal panel. If the MCP returns OK but no panel appears, collect sanitized popup diagnostics and a screenshot of the composer. The Edge right sidebar is not a criterion.

### Q: Is an inactive extension service worker an error?

Not necessarily. Manifest V3 workers suspend when idle. Use the popup diagnostics first. For advanced debugging, open the service worker console from edge://extensions/ or chrome://extensions/. The ChatGPT page console is a different context and cannot directly call extension-only chrome.tabs APIs.

## Updating, security and support

### Q: How do I update? Why are the versions different?

In the existing checkout, preserve any local edits first. The preview branch has been merged into main:

```powershell
git status --short
git fetch origin
git switch main
git pull --ff-only
npm run build:web-extension
```

The branch should be `main`. Reload the same installed extension, verify v0.4.8, and refresh ChatGPT. Relay is now v0.4.9-experimental: the components have independent version numbers. Do not remove the extension, change its loaded directory or re-enter credentials for a routine update.

To refresh the Windows tray and launcher icons, run `.\Install-AutoStart.cmd` when no work is in progress. Existing valid settings and credentials are retained. Restarting the relay clears task snapshots but v0.4.8 can restore verified, unexpired Native Session bindings. Extension-only upgrades do not normally need a relay restart.

### Q: What do the new icons mean?

The blue clock and progress bar identify Task Progress. v0.4.7 reduces transparent padding and enlarges the artwork for both the browser toolbar and Windows tray. Windows and the browser still control the actual icon slot size. The browser uses transparent rounded PNGs; Windows uses matching multi-resolution ICOs. Green means local relay and tunnel ready; amber means starting, waiting or a connection problem. The dot is not the AI's task completion rate or proof of an MCP handshake.

### Q: Does it use extra tokens or send my credentials to the maintainer?

Local timing, drawing and polling do not invoke an AI. Balanced milestone reports add tool usage. Actual tokens depend on model and task; JSON byte estimates are not billing measurements. [Reporting benchmark](token-efficiency.en.md).

The local installation credential is protected by Windows DPAPI and passed to the authorized extension through Native Messaging. You control your own Tunnel runtime key. Never share keys, tickets or sensitive logs in chats or issues. Reported task names travel through your own relay, whose snapshots are temporary.

### Q: What still needs verification?

A fresh conversation has succeeded in one real Edge environment. Reboot acceptance remains incomplete: successful tool responses alone do not verify the browser panel. Consecutive turns, parallel-chat isolation, cancellation, image generation with no MCP report, relay restart, Chrome and different accounts still need real acceptance. Native Session is a preview, not a documented OpenAI cross-host pairing guarantee.

For issues, include extension and relay versions, new or subsequent turn, connection indicator, panel screenshot and sanitized diagnostics. Redact sensitive task names. [GitHub Issues](https://github.com/elvis-ntu/codex-task-progres/issues).

### Q: How do I verify reboot recovery?

**Relay v0.4.8-experimental (December 3, 2026):** fixes a reproducible loss of Native Session reader bindings on relay restart. Existing managed Windows installations automatically save authenticated encrypted binding digests under `%LOCALAPPDATA%\CodexTaskProgressLive\native-bindings.v1` using the existing installation key. Update the same checkout and restart managed services while idle. The first successful native handshake after this update creates the recovery file; subsequent restarts can restore an unexpired matching session. New or rotated sessions require a fresh authorized claim, and active bindings or different owners cannot be replaced. No task rows, prompts, raw identifiers or claim tickets are saved. The browser extension remains v0.4.7. Focused Node/loopback tests passed; full Windows/Edge reboot acceptance remains pending.

Run `Invoke-RestMethod http://127.0.0.1:8789/health -TimeoutSec 3 | Format-List`. `nativeRecovery: empty` means no file yet; `ready` means the file was loaded or written successfully, not that a particular chat is linked. `read-error` or `write-error` means local recovery failed; `memory-only` means no recovery path is configured. First verify a real multi-step report, then restart the managed services and repeat in the same chat, followed by a fresh chat and an actual Windows reboot. Do not share the recovery file or credentials. Host app availability, iframe delivery and parallel-chat end-to-end acceptance remain outside the automated tests.


**Relay v0.4.9-experimental (2026-12-03):** additional sandbox-tested recovery fixes. A missing in-memory baseline after a mid-turn relay crash now returns actionable RECOVERY_REQUIRED instructions; the reporter must resend the full verified plan with the same turn ID and sequence zero. Unacknowledged offers permit a new link request on a later report after 90 seconds; a terminal report also requests linking if no offer is active. No task content is saved to disk. Update the existing checkout and restart managed services when idle; refresh the MCP tool definition if needed. Browser extension stays v0.4.7. See [sandbox verification](docs/sandbox-recovery-verification.md) for actual test commands and limitations.


### Safe updates for an existing managed Windows Git installation

Review local edits in the installed checkout with `git status --short`. When idle, run `git pull --ff-only`, then `.\Update-Live.ps1` only after pull succeeds. It verifies checkout/schedule/configuration paths, branch, clean worktree, tests and the running Relay version, stopping on failures. **Routine updates need no task registration or new key.** Reload the same installed extension (v0.4.8) and refresh ChatGPT. Run `.\Check-Connection.ps1`: `CheckoutMatchesConfiguration`, `ScheduleMatchesConfiguration` and `RelayVersionMatches` should all be True. Only an intentional installation move needs `.\Install-AutoStart.ps1` in the new checkout; on 0x80070005 use authorized elevation under the same Windows account, or contact your administrator if policy forbids it. Do not delete the existing task or reset credentials.


**December 3, 2026 — Windows deployment and recovery:** the tested Relay remains v0.4.9-experimental; extension v0.4.8 adds explicit Relay version and recovery diagnostics. The observed installation was initially running a different, older checkout (v0.4.2). After moving to the updated checkout, Windows denied a schedule write with HRESULT 0x80070005; the previous installer printed success anyway. Updating the existing scheduled action under the same elevated Windows account corrected the registered path. Before reboot, health reported v0.4.9 and recovery changed from empty to ready after a real native handshake. After the reported reboot, four same-conversation MCP reports (sequence 0–3) returned OK, with no connect call. This verifies same-conversation report/link recovery in that environment, not visual rendering or every fresh conversation. See [deployment verification](windows-deployment-verification.md).
