# Install Task Progress for ChatGPT Web Chat

[Product overview](../README.md) · [繁體中文](web-persistent-progress.md) · [FAQ](web-chat-faq.en.md)

**Unified main branch; Native Session preview feature:** extension v0.4.8, relay v0.4.9-experimental. Windows / Chrome and Edge. New conversations need no pasted pairing text when the app is available and invoked. For Eco, Detailed and legacy visible setup, see the [historical v0.3.7 guide](https://github.com/elvis-ntu/codex-task-progres/blob/03f4a20457d2d2a5e74b67d963eccfeec94b5936/docs/web-persistent-progress.en.md).

## 1. Requirements and installation

Use Node.js 20.12+, Git, Windows PowerShell 5.1, Chrome/Edge with unpacked extension access, and a ChatGPT workspace that permits custom MCP write tools. Follow [OpenAI's Secure MCP Tunnel guide](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) to obtain your own Tunnel ID, runtime API key and official [Tunnel Client](https://github.com/openai/tunnel-client/releases/latest). Never share the key with the project maintainer or paste it into chat.

For a new installation:

```powershell
git clone --branch main https://github.com/elvis-ntu/codex-task-progres.git task-progress-live
cd task-progress-live
npm run build:web-extension
```

If you already use the preview branch or an older version, keep your existing checkout. In edge://extensions/ or chrome://extensions/, enable Developer mode where allowed, load unpacked `dist/web-extension`, pin Task Progress and refresh ChatGPT.

## 2. Start the Windows relay and tunnel

Stop any old manually started Task Progress processes using their own controls. Do not kill unrelated Node processes. In the installation directory:

```powershell
.\Install-AutoStart.cmd
.\Check-Connection.ps1
```

The installer manages dependencies, the official Tunnel Client and relay startup at Windows login. Check Relay, TunnelHealth, TunnelReady and AutoStart. Local health is not proof of a ChatGPT MCP session.

## 3. Enable Native Session once

Copy the 32-character extension ID from your browser's extensions management page (not a secret key). In the checkout:

```powershell
.\Enable-NativeSession.cmd
Invoke-RestMethod http://127.0.0.1:8789/health -TimeoutSec 3 | Format-List
```

Enter the extension ID when asked. Verify `nativeSession: True`. If startup has just begun, recheck health rather than reinstalling. On a regular ChatGPT tab, open the toolbar popup and select **Connect local Native Session (first activation)** (連接本機 Native Session（首次啟用）). Grant Native Messaging and loopback access.

The resulting global settings should enable automatic pairing, Balanced mode, `http://127.0.0.1:8789` and Native Session, with both legacy draft-text options off. If an old conversation has a conflicting override, select **Use global settings for this conversation**. Do not copy credentials.

## 4. Connect the ChatGPT MCP app

Use [OpenAI's custom MCP guide](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt). Create or connect Task Progress Live in an authorized workspace via your own Secure MCP Tunnel to the same relay's `http://127.0.0.1:8789/mcp`. Complete installation/administrator approval as required. The tools should include `report_task_progress` (optional channel) and `connect_task_progress`. If upgrading from an old tool schema, refresh the MCP tools in the workspace management interface after updating the relay. An icon-only extension update does not change the MCP schema.

Start an ordinary new conversation and make a multi-step request. Select Task Progress Live via @ if ChatGPT does not make the tools available automatically. When the widget connects, the panel immediately above the ChatGPT message composer should receive real tasks. No Edge/Chrome right sidebar is required; that is distinct from the Windows Codex Desktop companion panel. Simple questions or unreported turns may show only a timer.

## 5. Update and maintain

```powershell
git status --short
git fetch origin
git switch main
git pull --ff-only
npm run build:web-extension
```

Confirm the branch is `main`, reload the same installed extension and refresh ChatGPT. Do not remove it or change its loaded directory. v0.4.7 consolidates the Native Session preview into main, enlarges icons and updates documentation; relay is now v0.4.9-experimental.

To refresh the Windows tray and launcher icons, run `.\Install-AutoStart.cmd` with no active work, then `.\Check-Connection.ps1`. Existing valid configuration, Native Session and credentials are retained. Restarting the relay clears snapshots; v0.4.8 restores verified, unexpired bindings when the host identity matches. A new session requires a fresh authorized handshake. Existing Native Session users do not need to repeat Enable-NativeSession or enter keys; first-time users upgrading from legacy mode still need sections 3 and 4.

| Windows service action | Command |
| --- | --- |
| Start | `.\Start-Live.ps1` |
| Stop | `.\Stop-Live.ps1` |
| Diagnose | `.\Check-Connection.ps1` |
| Update launcher and icons | `.\Install-AutoStart.cmd` |
| Remove login startup | `.\Uninstall-AutoStart.ps1` |

## 6. Acceptance and troubleshooting

On December 2, 2026 a real fresh window/conversation paired automatically and displayed 3/3 completed tasks, 100% and individual durations. [Actual capture (English-localized)](product/web-native-20261202.en.svg). The later Windows reboot check verified tool responses only, not browser rendering; tray and diagnostics also disagreed. Reopen diagnostics and follow the [reboot troubleshooting FAQ](web-chat-faq.en.md). Reboot, consecutive and parallel turns still need end-to-end acceptance. Start with the [Web Chat FAQ](web-chat-faq.en.md); reinstalling is not the default solution.

[Technical design and limits](native-session-pairing.md) · [Legacy guide](https://github.com/elvis-ntu/codex-task-progres/blob/03f4a20457d2d2a5e74b67d963eccfeec94b5936/docs/web-persistent-progress.en.md) · [Issues](https://github.com/elvis-ntu/codex-task-progres/issues)

**Relay v0.4.8-experimental (December 3, 2026):** fixes a reproducible loss of Native Session reader bindings on relay restart. Existing managed Windows installations automatically save authenticated encrypted binding digests under `%LOCALAPPDATA%\CodexTaskProgressLive\native-bindings.v1` using the existing installation key. Update the same checkout and restart managed services while idle. The first successful native handshake after this update creates the recovery file; subsequent restarts can restore an unexpired matching session. New or rotated sessions require a fresh authorized claim, and active bindings or different owners cannot be replaced. No task rows, prompts, raw identifiers or claim tickets are saved. The browser extension remains v0.4.7. Focused Node/loopback tests passed; full Windows/Edge reboot acceptance remains pending.


**Relay v0.4.9-experimental (2026-12-03):** additional sandbox-tested recovery fixes. A missing in-memory baseline after a mid-turn relay crash now returns actionable RECOVERY_REQUIRED instructions; the reporter must resend the full verified plan with the same turn ID and sequence zero. Unacknowledged offers permit a new link request on a later report after 90 seconds; a terminal report also requests linking if no offer is active. No task content is saved to disk. Update the existing checkout and restart managed services when idle; refresh the MCP tool definition if needed. Browser extension stays v0.4.7. See [sandbox verification](docs/sandbox-recovery-verification.md) for actual test commands and limitations.


### Safe updates for an existing managed Windows Git installation

Review local edits in the installed checkout with `git status --short`. When idle, run `git pull --ff-only`, then `.\Update-Live.ps1` only after pull succeeds. It verifies checkout/schedule/configuration paths, branch, clean worktree, tests and the running Relay version, stopping on failures. **Routine updates need no task registration or new key.** Reload the same installed extension (v0.4.8) and refresh ChatGPT. Run `.\Check-Connection.ps1`: `CheckoutMatchesConfiguration`, `ScheduleMatchesConfiguration` and `RelayVersionMatches` should all be True. Only an intentional installation move needs `.\Install-AutoStart.ps1` in the new checkout; on 0x80070005 use authorized elevation under the same Windows account, or contact your administrator if policy forbids it. Do not delete the existing task or reset credentials.


**December 3, 2026 — Windows deployment and recovery:** the tested Relay remains v0.4.9-experimental; extension v0.4.8 adds explicit Relay version and recovery diagnostics. The observed installation was initially running a different, older checkout (v0.4.2). After moving to the updated checkout, Windows denied a schedule write with HRESULT 0x80070005; the previous installer printed success anyway. Updating the existing scheduled action under the same elevated Windows account corrected the registered path. Before reboot, health reported v0.4.9 and recovery changed from empty to ready after a real native handshake. After the reported reboot, four same-conversation MCP reports (sequence 0–3) returned OK, with no connect call. This verifies same-conversation report/link recovery in that environment, not visual rendering or every fresh conversation. See [deployment verification](windows-deployment-verification.md).
