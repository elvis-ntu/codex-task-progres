# Install myGPT Task Progress Bar for ChatGPT Web Chat

[Product overview](../README.md) · [繁體中文](web-persistent-progress.md) · [FAQ](web-chat-faq.en.md)

**Unified main branch; Native Session preview feature:** myGPT Task Progress Bar v0.4.17 (all project-owned components). Windows / Chrome and Edge. New conversations need no pasted pairing text when the app is available and invoked. For Eco, Detailed and legacy visible setup, see the [historical v0.3.7 guide](https://github.com/elvis-ntu/codex-task-progres/blob/03f4a20457d2d2a5e74b67d963eccfeec94b5936/docs/web-persistent-progress.en.md).

## 1. Requirements and installation

Use Node.js 20.12+, Git, Windows PowerShell 5.1, Chrome/Edge with unpacked extension access, and a ChatGPT workspace that permits custom MCP write tools. Follow the field-by-field guide below to obtain your own Tunnel ID, runtime API key and official [Tunnel Client](https://github.com/openai/tunnel-client/releases/latest). Never share the key with the project maintainer or paste it into chat.

For a new installation:

```powershell
git clone --branch main https://github.com/elvis-ntu/codex-task-progres.git task-progress-live
cd task-progress-live
npm run build:web-extension
```

If you already use the preview branch or an older version, keep your existing checkout. In edge://extensions/ or chrome://extensions/, enable Developer mode where allowed, load unpacked `dist/web-extension`, pin myGPT Task Progress Bar and refresh ChatGPT.

### First-time Tunnel and MCP setup (field-by-field)

Use separate tunnels, runtime keys and ChatGPT apps for independently running home and office relays. These are naming examples; preserve an existing working office configuration.

| Field | Home PC | Office PC |
| --- | --- | --- |
| Tunnel name | `Task-Progress-Home` | `Task-Progress-Office` |
| Runtime API key name | `Task-Progress-Home-Runtime` | `Task-Progress-Office-Runtime` |
| ChatGPT MCP name | `Task Progress Live - Home` | `Task Progress Live - Office` |

**A. Create the tunnel**

1. Open [Platform tunnel settings](https://platform.openai.com/settings/organization/tunnels), select the authorized organization and create a tunnel.
2. Enter `Task-Progress-Home` as Name and, if offered, `Task Progress Live - Home PC` as Description.
3. Associate both the managing Platform organization and the actual target ChatGPT workspace. Keep the existing office tunnel intact.
4. Copy the generated `tunnel_...` ID for the local installer; it is neither the display name nor an API key.

**B. Create the runtime key**

1. Open [Platform API Keys](https://platform.openai.com/api-keys), select the appropriate organization and project, and create a dedicated key named `Task-Progress-Home-Runtime`.
2. Organization-level tunnel RBAC requires Tunnels Read + Manage for creation/editing; Tunnels Read + Use for running the client or selecting a tunnel in ChatGPT. The runtime key needs effective runtime permissions, not an admin API key or Manage. If controls are missing, ask the authorized administrator; do not bypass restrictions with an unrestricted key.
3. Keep the secret locally; never paste it into ChatGPT, GitHub, screenshots or command arguments.

**C. Return to the installer**

| Prompt | Value |
| --- | --- |
| Full path to tunnel-client.exe (manual setup only, if requested) | Permanent path to the extracted official executable; no repeated download if an installer already handled it |
| Existing tunnel ID | Actual `tunnel_...` ID from A |
| Runtime API key (input hidden) | Key from B; invisible input is expected |

Enter each value and press Enter. The managed Windows installer uses DPAPI for credentials and launches the relay and tunnel client with `http://127.0.0.1:8789/mcp`. Do not start a second tunnel process. Reuse valid credentials for routine updates. Confirm Relay, TunnelHealth and TunnelReady are True before configuring ChatGPT.

**D. Create the ChatGPT MCP app**

Open [ChatGPT Plugins](https://chatgpt.com/plugins), choose the target workspace, and use the add custom MCP server action. Obtain administrator approval where required.

| Field | Home PC example |
| --- | --- |
| Name | `Task Progress Live - Home` |
| Description (if offered) | Live AI task milestones and progress for the home PC |
| Connection | Tunnel |
| Tunnel | `Task-Progress-Home` or the actual tunnel ID from A |
| Authentication (if offered) | This relay has no separate OAuth; select No authentication/None only in the authorized private tunnel/workspace. Do not bypass additional organizational authentication requirements. |

Do not paste the runtime key here or use the loopback URL as a public MCP endpoint. Review the warning, create the app and verify that discovery includes `report_task_progress` and `connect_task_progress`. Enable Native Session and Balanced below. Explicitly select the home app in a fresh multi-step chat; do not assume automatic machine selection.

If the tunnel is not listed, check workspace association and Tunnels Read + Use instead of reinstalling. Checked against the [Secure MCP Tunnel guide](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) and [ChatGPT custom MCP instructions](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt); signed-in fields may vary.

## 2. Start the Windows relay and tunnel

Stop any old manually started myGPT Task Progress Bar processes using their own controls. Do not kill unrelated Node processes. In the installation directory:

```powershell
.\Install-AutoStart.cmd
.\Check-Connection.ps1
```

The installer manages dependencies, the official Tunnel Client and relay startup at Windows login. Check Relay, TunnelHealth, TunnelReady and AutoStart. Local health is not proof of a ChatGPT MCP session.

## 3. Enable Native Session once

**Where to find the extension ID (first setup or relocation):** In the Edge profile you actually use for ChatGPT, open `edge://extensions/` (Chrome: `chrome://extensions/`). Enable Developer mode if permitted, find **myGPT Task Progress Bar**, and copy the complete 32 lowercase letters following `ID:` below its description. If the card does not show the ID, open Details. Alternatively, expand Advanced settings in myGPT Task Progress Bar and use the Copy extension ID (not a key) button.

![Actual Edge extension card showing the ID below the description](product/edge-extension-id.webp)

*Actual Edge screenshot (v0.4.12). The pictured ID is an example only. Use your own active extension's ID, not the API key, Tunnel ID, or local credential.*

In the registered Relay checkout:

```powershell
.\Enable-NativeSession.cmd
Invoke-RestMethod http://127.0.0.1:8789/health -TimeoutSec 3 | Format-List
```

Enter the extension ID when asked. Verify `nativeSession: True`. If startup has just begun, recheck health rather than reinstalling. On a regular ChatGPT tab, open the toolbar popup and click **Balanced** or **Detailed**. If permissions are missing, the extension opens its official settings tab; click Allow browser connection and approve the browser's prompt. There is no Save action.

The resulting global settings should enable automatic pairing, the selected Balanced or Detailed mode, `http://127.0.0.1:8789` and Native Session, with both legacy draft-text options off. If an old conversation has a conflicting override, select **Use global settings for this conversation**. Do not copy credentials.

**Relocation / duplicate-install cleanup:** Keep one permanent Git checkout. For ordinary updates, rebuild and Reload the same loaded directory and preserve its extension ID. When deliberately relocating, disable the old extension, load `dist/web-extension` from the new checkout, verify its actual path and ID in Details, then run `Enable-NativeSession.cmd` from the registered Relay checkout with the currently active extension ID. If the Relay checkout also moves, migrate the Windows startup registration first. Relocation may create a different extension ID and storage area; old conversation bindings are not guaranteed to carry over. Verify progress in a fresh conversation, check CLI/desktop references, and back up uncommitted changes before removing the old copy. Preserve the native host and authorization data in `%LOCALAPPDATA%\CodexTaskProgressLive`.

**Acceptance:** Browser permission approval is not proof of saved Native Session settings or a connected progress panel. Return to a real ChatGPT conversation, refresh the page, and open myGPT Task Progress Bar from the toolbar to select Balanced or Detailed. Check that `globalSaved`, `globalEnabled`, `native`, and `hasNativeCredential` are true; on a supported existing conversation, verify the composer is mounted and actual task snapshots appear. Diagnostics from the extension settings tab itself may show `unsupported-route` or `content-script-unreachable` because it is not a ChatGPT tab.

**Switch reporting modes:** Click **Off**, **Eco**, **Balanced**, or **Detailed** in the extension. The selected mode is saved immediately by the background worker; there is no Save button. Native authorization and the reader identity are retained while switching modes or pausing. A previously disabled local installation uses Native by default on selecting Balanced or Detailed. An already enabled legacy installation retains its transport; choose Native under Advanced settings to migrate. Only if browser permissions are missing will the extension open its stable settings page for explicit permission approval. Advanced and diagnostics are collapsed by default. Detailed needs Relay v0.4.10-experimental or newer. Existing per-chat overrides take precedence. [One-click settings](quick-settings.md).

## 4. Connect the ChatGPT MCP app

Use [OpenAI's custom MCP guide](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt). Create or connect Task Progress Live in an authorized workspace via your own Secure MCP Tunnel to the same relay's `http://127.0.0.1:8789/mcp`. Complete installation/administrator approval as required. The tools should include `report_task_progress` (optional channel) and `connect_task_progress`. If upgrading from an old tool schema, refresh the MCP tools in the workspace management interface after updating the relay. An icon-only extension update does not change the MCP schema.

Start an ordinary new conversation and make a multi-step request. Select Task Progress Live via @ if ChatGPT does not make the tools available automatically. When the widget connects, the panel immediately above the ChatGPT message composer should receive real tasks. No Edge/Chrome right sidebar is required; that is distinct from the Windows Codex Desktop companion panel. Simple questions or unreported turns may show only a timer.

## 5. Update and maintain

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

**v0.4.17 naming candidate (2026-12-04):** unify project-owned display names as myGPT Task Progress Bar and advance all release metadata together. Installation IDs, MCP tool names, browser identity, scheduled task and credentials remain unchanged. Platform-managed app names remain separate; confirm brand compliance before public release.

**v0.4.16 preview (2026-12-04):** Task Progress uses a single product release version for the Codex CLI plugin/MCP, Desktop companion panel, Windows supervisor, Relay and Web extension. Root `package.json` is the version authority; build and package tests reject drift. Diagnostics identify mismatched or unverified running components. MCP protocol dates, minimum compatibility versions, the third-party Tunnel Client and platform-managed ChatGPT app metadata are not Task Progress product versions and remain independent. Preserve install paths, browser ID, keys and pairing. This is not completion of the unified installer or live Windows acceptance.

**v0.4.15 preview (2026-12-04):** identifies the merged stale-progress fix in [PR #16](https://github.com/elvis-ntu/codex-task-progres/pull/16). Accept genuine same-turn task/count updates during host idle and label missing final reports. Corrects the omitted extension version bump. Web-only version change; Relay remains v0.4.10-experimental and CLI v0.4.0. Retain the existing extension ID and authorizations. All five PR #16 CI workflows passed; live ChatGPT/Windows acceptance remains separate.

**v0.4.14 preview (2026-12-03):** the browser popup reads its actual loaded manifest version instead of a hardcoded label. The Windows tray shows the supervisor package version captured at startup and the live Relay version from its health endpoint. `Check-Connection.ps1` compares the source and built web-package versions; this does not prove which package Edge has loaded. The Relay protocol version remains v0.4.10-experimental. Update the same registered checkout while idle, then Reload the existing extension and refresh ChatGPT. No MCP schema or reporting policy changed in this maintenance update. Focused popup initialization tests passed; Windows and installed-browser acceptance are separate.

**v0.4.13 preview (2026-12-03):** preserves last-confirmed task rows across ambiguous tool-approval pauses and resumes; resumes live progress only on verified task changes, accepts terminal reports, and distinguishes unreported turns from real progress. Detailed now explicitly requests verified `count: { done, total }` at meaningful checkpoints; metric columns accommodate typical percentages and counts. This release updates MCP reporting guidance without changing the schema or Relay protocol version. After updating, reload the existing extension, restart the managed Relay (the updater does this), refresh the Task Progress Live MCP tool definitions, and refresh ChatGPT. No new key, new extension ID, or reinstallation is needed for an intact installation. See [PR #14](https://github.com/elvis-ntu/codex-task-progres/pull/14) and the Web Chat FAQ. The 22 focused Node tests passed again on the candidate; real ChatGPT approval/resume and Detailed counts still require live acceptance. Dot is not supported by this release.

For an intentional move to a different checkout, run .\Install-AutoStart.ps1 from the new root while idle. Existing valid credentials and recovery state are reused. If Task Scheduler denies access (0x80070005), use authorized elevation under the same Windows account; if policy forbids this, contact the administrator. Do not delete the task or bypass permissions.

| Windows service action | Command |
| --- | --- |
| Routine Git update | `.\Update-Live.ps1` |
| Start | `.\Start-Live.ps1` |
| Stop | `.\Stop-Live.ps1` |
| Restart | `.\Restart-Live.ps1` |
| Diagnose | `.\Check-Connection.ps1` |
| Update launcher and icons | `.\Install-AutoStart.cmd` |
| Remove login startup | `.\Uninstall-AutoStart.ps1` |

**Restart managed services only:** From the registered checkout while idle, run `.\Restart-Live.ps1`. It validates the installation, waits for managed services to stop, then verifies the expected Relay on startup. No source update, task re-registration or credential changes. Refresh the ChatGPT tab in Edge afterward.

## 6. Acceptance and troubleshooting

### MCP SSE probe HTTP 429 and No progress report

Home-PC report on 2026-12-04: the composer panel was visible but reporting failed. An actual tool call in the troubleshooting conversation returned `McpServerError: MCP SSE probe returned 429 from openai.org`. This confirms a rejected probe, not the precise limiting mechanism, the local relay's state, or a platform-wide outage.

1. Do not reinstall, recreate the tunnel, rotate credentials or repeatedly hammer the tool.
2. Check Relay, TunnelHealth, TunnelReady and NativeSession in the Windows tray diagnostics. If needed, inspect local tunnel endpoints `http://127.0.0.1:8790/healthz` and `http://127.0.0.1:8790/readyz`. Address unhealthy local components first.
3. If healthy, select the matching computer's MCP app in ChatGPT and check [OpenAI Status](https://status.openai.com/); no listed incident does not prove an individual connection is healthy.
4. Honor Retry-After if supplied; otherwise avoid rapid retries. For persistent 429, contact OpenAI Support with redacted error text, timestamps and relevant workspace/tunnel identifiers. The [tunnel guide](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) documents default traffic limits; the specific limit involved here is unconfirmed.
5. Acceptance requires a successful MCP report and real task rows, not just a timer or No progress report.

On December 2, 2026 a real fresh window/conversation paired automatically and displayed 3/3 completed tasks, 100% and individual durations. [Actual capture (English-localized)](product/web-native-20261202.en.svg). The later Windows reboot check verified tool responses only, not browser rendering; tray and diagnostics also disagreed. Reopen diagnostics and follow the [reboot troubleshooting FAQ](web-chat-faq.en.md). Reboot, consecutive and parallel turns still need end-to-end acceptance. Start with the [Web Chat FAQ](web-chat-faq.en.md); reinstalling is not the default solution.

[Technical design and limits](native-session-pairing.md) · [Legacy guide](https://github.com/elvis-ntu/codex-task-progres/blob/03f4a20457d2d2a5e74b67d963eccfeec94b5936/docs/web-persistent-progress.en.md) · [Issues](https://github.com/elvis-ntu/codex-task-progres/issues)

**Relay v0.4.8-experimental (December 3, 2026):** fixes a reproducible loss of Native Session reader bindings on relay restart. Existing managed Windows installations automatically save authenticated encrypted binding digests under `%LOCALAPPDATA%\CodexTaskProgressLive\native-bindings.v1` using the existing installation key. Update the same checkout and restart managed services while idle. The first successful native handshake after this update creates the recovery file; subsequent restarts can restore an unexpired matching session. New or rotated sessions require a fresh authorized claim, and active bindings or different owners cannot be replaced. No task rows, prompts, raw identifiers or claim tickets are saved. At this historical Relay release, the browser extension was v0.4.7. Focused Node/loopback tests passed; full Windows/Edge reboot acceptance remains pending.


**Relay v0.4.9-experimental (2026-12-03):** additional sandbox-tested recovery fixes. A missing in-memory baseline after a mid-turn relay crash now returns actionable RECOVERY_REQUIRED instructions; the reporter must resend the full verified plan with the same turn ID and sequence zero. Unacknowledged offers permit a new link request on a later report after 90 seconds; a terminal report also requests linking if no offer is active. No task content is saved to disk. Update the existing checkout and restart managed services when idle; refresh the MCP tool definition if needed. At this historical Relay release, the browser extension was v0.4.7. See [sandbox verification](sandbox-recovery-verification.md) for actual test commands and limitations.

**Acceptance:** On December 2 a real new Edge conversation showed 3/3 and 100%. On December 3, v0.4.9 saved a verified binding before reboot; after the reported Windows reboot, all four same-conversation MCP reports returned OK without another connect call. This supports automatic link/report recovery in that environment. The post-reboot panel rendering and a fresh conversation after reboot remain unverified. Native Session remains a preview; the Windows desktop panel is not an official native sidebar. [Windows deployment and recovery evidence](windows-deployment-verification.md).

**Installed Chromium acceptance:** extension v0.4.10 packages its service-worker module graph under a content-addressed filename; Relay remains v0.4.10-experimental. Both the original v0.4.9 and v0.4.10 candidate passed the real installed-browser scenario when Chrome's extension manager explicitly reloaded the package before reloading the chat page. This is prevention of stale worker code, not proof that stale code was the sole cause of the earlier user's failure. The new browser acceptance suite uses actual popup actions, real Native Messaging (Linux fixture host), production MCP HTTP relay and widget, and a synthetic ChatGPT page. See [browser acceptance evidence](installed-browser-verification.md).

**Settings recovery (introduced in v0.4.11):** An enabled Native Session with a missing/rejected credential can recover through the previously authorized local host when the original reader identity and permissions remain intact; automatic recovery does not overwrite saved settings. For a previously disabled local profile, select Balanced or Detailed; an enabled legacy profile can explicitly select Native under Advanced settings. Per-chat overrides and opt-outs are respected. The panel identifies pairing failures. The current Relay uses the unified product version. [Verification evidence](native-settings-recovery-verification.md).
