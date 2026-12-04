# myGPT Task Progress Bar

> **Naming candidate (v0.4.17):** Product labels follow the maintainer's requested name. This is an independent community project, not an OpenAI product or endorsement. Verify the [OpenAI brand guidelines](https://openai.com/brand/) before any public release or directory listing. The proposed name still contains GPT; it is not cleared for public distribution. Existing platform-managed MCP app names (Task Progress Live / Home), installation identifiers and connection settings are not renamed by local updates.

> **Public-release plan (2026-12-04):** Current builds are developer previews, not a fully verified one-click consumer installer. [Installation retrospective and productization roadmap](docs/installation-productization.en.md).

**See what your AI is doing. Right where you work.**

**Latest: myGPT Task Progress Bar v0.4.17 — one main-branch installation** · [Legacy v0.3.7 (historical)](https://github.com/elvis-ntu/codex-task-progres/tree/03f4a20457d2d2a5e74b67d963eccfeec94b5936) · [Web Chat FAQ](docs/web-chat-faq.en.md)


[繁體中文](README.zh-TW.md) · [Install & update](#install--update) · [Features](#platform-setup--features) · [Token usage](#token-usage) · [Privacy](#privacy--security)

Whether you code in a terminal, work in the Codex desktop app, or run a long ChatGPT task in your browser, myGPT Task Progress Bar keeps milestones, progress bars and elapsed time in view. No more asking the AI how far it has got.

<p align="center"><a href="docs/product/platforms.webp"><img src="docs/product/platforms.webp" alt="myGPT Task Progress Bar supports CLI, Desktop and Web Chat" width="760"></a></p>

<table>
<tr>
<th width="33%">Codex CLI</th>
<th width="33%">Codex Desktop (Windows)</th>
<th width="33%">ChatGPT Web Chat</th>
</tr>
<tr>
<td align="center" valign="top"><a href="docs/cli-footer.png"><img src="docs/cli-footer.png" alt="Codex CLI footer with task progress and usage information" width="300"></a></td>
<td align="center" valign="top"><a href="docs/product/windows-progress.en.svg"><img src="docs/product/windows-progress.en.svg" alt="English-localized Windows companion progress panel" width="300"></a></td>
<td align="center" valign="top"><a href="docs/product/web-native-20261202.en.svg"><img src="docs/product/web-native-20261202.en.svg" alt="Real December 2 Web Chat panel showing three completed tasks in 11 seconds" width="300"></a></td>
</tr>
<tr>
<td align="center">Integrated terminal footer</td>
<td align="center">Right side of the Windows Codex window (movable companion)</td>
<td align="center">Persistent panel above the composer</td>
</tr>
</table>

*Click to enlarge. The CLI capture is an actual terminal view. Desktop and Web Chat images use English-localized labels from real captures; they are not new English-host test runs. The Web Chat image is from the December 2, 2026 Native Session acceptance (3/3 tasks, 11s). [Original captures and image notes](docs/product/screenshots.md).*

**One project. Three workspaces.** The Web preview checkout also contains the CLI plugin and Windows desktop panel, so you can install and use all three on the same computer. Each surface tracks its own supported task source; this is not a promise that one chat's progress is automatically synchronized across every host.

## Install & update

### Download

| Package | Included | Download |
| --- | --- | --- |
| **Unified source — all platforms** | myGPT Task Progress Bar v0.4.17: CLI, Windows floating panel and login manager, Chrome/Edge Native Session preview | [Source ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip) · [Main branch](https://github.com/elvis-ntu/codex-task-progres/tree/main) |

Install [Node.js](https://nodejs.org/) 20.12+ and [Git](https://git-scm.com/) if using Git. Keep one checkout in a permanent folder. To get the all-platform version on a new machine:

```powershell
git clone --branch main https://github.com/elvis-ntu/codex-task-progres.git task-progress
cd task-progress
```

Alternatively, extract the matching ZIP and open a terminal in that folder. Then set up only the surfaces you want below. There is no paid hosted myGPT Task Progress Bar account to create.

### Update an existing installation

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

**Restart managed services only:** From the registered checkout while idle, run `.\Restart-Live.ps1`. It validates the installation, waits for managed services to stop, then verifies the expected Relay on startup. No source update, task re-registration or credential changes. Refresh the ChatGPT tab in Edge afterward.

**Local Codex CLI/Windows companion only:** run `git pull --ff-only` in the existing clean checkout, then restart Codex and the companion after pull succeeds. Run `npm ci` if dependencies changed. No Tunnel or Web Chat installer is required. ZIP users update the existing folder while preserving settings and pairings.

[Full local Codex guide](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.en.md) · [Full Web Chat guide](docs/web-persistent-progress.en.md)

## Platform setup & features

### 1. Codex CLI — progress in your terminal

<a href="docs/cli-footer.png"><img src="docs/cli-footer.png" alt="Codex CLI statusline screenshot" width="820"></a>

See the current turn's timer, completed milestones, verified counts and supported statusline information such as model, Context, quota, tokens and Git branch. No cloud relay or Tunnel key is required for local Codex.

Requires Codex CLI 0.171.0+ and Node.js 20.12+. From the chosen permanent checkout, run in PowerShell:

```powershell
$progressRoot = (Get-Location).Path
codex plugin marketplace add $progressRoot
codex plugin add task-progress@codex-task-progress
codex mcp add task-progress -- node (Join-Path $progressRoot 'statusline.mjs')
codex features enable tui_extensions_statusline
```

Restart Codex. Enter `/statusline`, choose **Choose a status line provider**, and select **myGPT Task Progress Bar**. Configure your user `AGENTS.md` using [reporting setup](REPORTING.md#english) so future local conversations reuse native plans or report verified milestones. The footer's available rows are controlled by Codex; a compact mode is available for narrow terminals.

[macOS/Linux commands, setup and troubleshooting](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.en.md#cli-setup)

### 2. Codex Desktop — keep progress beside your work

<img src="docs/product/windows-progress.en.svg" alt="Windows companion panel showing task progress and an estimated time" width="480">

Place the movable Windows companion progress panel on the **right side of the Codex Desktop window**. Pin it on top or let it follow the selected Codex window. It tracks local Codex session logs, displays milestones, timing and available counts, and can estimate remaining time from completed task timings. The estimate is not a guarantee.

Requires Windows PowerShell 5.1 and Node.js 20.12+. Double-click `Start-Codex-Progress.cmd`, or run:

```powershell
# Preview the interface with sample tasks.
.\Start-Codex-Progress.cmd -Demo
# Close the demo, then start tracking local work.
.\Start-Codex-Progress.cmd
```

Choose the local conversation or use the most recently active one. Select **Follow window**, click the Codex Desktop window, and drag the companion to the preferred right-side position. The follow mode preserves its relative placement within the selected window. This is a companion window; the official desktop app's native sidebar is not replaced. Cloud-only conversations without a local Codex session log are not tracked by this edition.

[Complete Windows panel guide](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.en.md#windows-floating-panel)

### 3. ChatGPT Web Chat — live progress above your message box

<a href="docs/product/web-native-20261202.en.svg"><img src="docs/product/web-native-20261202.en.svg" alt="December 2 Native Session Web Chat acceptance: three tasks, 11 seconds, 100%, above the composer" width="920"></a>

*Actual December 2 Native Session progress capture, cropped to the panel and composer with English-localized labels. [Original capture](docs/product/web-native-20261202.zh-TW.webp).*

<img src="web-extension/icons/icon-128.png" width="72" alt="Transparent rounded clock and progress bar icon">

**Where it appears:** immediately above the ChatGPT message composer. Edge/Chrome does **not** need a separate right sidebar. The Windows tray icon manages services; it is not a task progress panel.

**Native Session (preview v0.4.17):** configure once, without pasting pairing instructions or keys into regular new chats. On December 2, 2026 a real fresh Edge window/conversation displayed a successful connection, 3/3 tasks, individual times and 100% terminal state (11 seconds). This capture predates the later Windows reboot check. ChatGPT still controls MCP availability and invocation on each turn; multi-turn and parallel-conversation isolation require further acceptance.

**Setup:** build and load the extension, install the relay with your own Secure MCP Tunnel, run Enable-NativeSession.cmd, then click Balanced or Detailed in the toolbar popup; grant browser permissions only if required. Check the two new MCP tools. After one-time setup, make normal requests; use @ to select Task Progress Live when the host requires it. Native Session supports local Balanced and Detailed; Eco displays timing only.

**Where to find the extension ID (first setup or relocation):** In the Edge profile you actually use for ChatGPT, open `edge://extensions/` (Chrome: `chrome://extensions/`). Enable Developer mode if permitted, find **myGPT Task Progress Bar**, and copy the complete 32 lowercase letters following `ID:` below its description. If the card does not show the ID, open Details. Alternatively, expand Advanced settings in myGPT Task Progress Bar and use the Copy extension ID (not a key) button.

![Actual Edge extension card showing the ID below the description](docs/product/edge-extension-id.webp)

*Actual Edge screenshot (v0.4.12). The pictured ID is an example only. Use your own active extension's ID, not the API key, Tunnel ID, or local credential.*

**Relocation / duplicate-install cleanup:** Keep one permanent Git checkout. For ordinary updates, rebuild and Reload the same loaded directory and preserve its extension ID. When deliberately relocating, disable the old extension, load `dist/web-extension` from the new checkout, verify its actual path and ID in Details, then run `Enable-NativeSession.cmd` from the registered Relay checkout with the currently active extension ID. If the Relay checkout also moves, migrate the Windows startup registration first. Relocation may create a different extension ID and storage area; old conversation bindings are not guaranteed to carry over. Verify progress in a fresh conversation, check CLI/desktop references, and back up uncommitted changes before removing the old copy. Preserve the native host and authorization data in `%LOCALAPPDATA%\CodexTaskProgressLive`.

**Acceptance:** Browser permission approval is not proof of saved Native Session settings or a connected progress panel. Return to a real ChatGPT conversation, refresh the page, and open myGPT Task Progress Bar from the toolbar to select Balanced or Detailed. Check that `globalSaved`, `globalEnabled`, `native`, and `hasNativeCredential` are true; on a supported existing conversation, verify the composer is mounted and actual task snapshots appear. Diagnostics from the extension settings tab itself may show `unsupported-route` or `content-script-unreachable` because it is not a ChatGPT tab.

**Switch reporting modes:** Click **Off**, **Eco**, **Balanced**, or **Detailed** in the extension. The selected mode is saved immediately by the background worker; there is no Save button. Native authorization and the reader identity are retained while switching modes or pausing. A previously disabled local installation uses Native by default on selecting Balanced or Detailed. An already enabled legacy installation retains its transport; choose Native under Advanced settings to migrate. Only if browser permissions are missing will the extension open its stable settings page for explicit permission approval. Advanced and diagnostics are collapsed by default. Detailed needs Relay v0.4.10-experimental or newer. Existing per-chat overrides take precedence. [One-click settings](docs/quick-settings.md).

**First-time Tunnel setup?** See the [field-by-field guide](docs/web-persistent-progress.en.md#first-time-tunnel-and-mcp-setup-field-by-field) for home/office naming, runtime permissions and MCP fields, plus [HTTP 429 troubleshooting](docs/web-persistent-progress.en.md#mcp-sse-probe-http-429-and-no-progress-report).

**[Full installation and update guide](docs/web-persistent-progress.en.md) · [Web Chat FAQ](docs/web-chat-faq.en.md)**

The browser and Windows tray use matching blue clock/progress icons. v0.4.7 enlarges the visible artwork within the system icon slots, retaining transparent rounded corners. A green tray dot means local relay and tunnel ready; amber means waiting or connection trouble, not AI completion. Run `.\Install-AutoStart.cmd` while idle to refresh the Windows tray/launcher icons and retain valid saved settings and credentials.

## Token usage

Choose how much reporting detail you want. The timer, drawing, local log reading and snapshot polling do not call an AI model.

| Mode | Typical use | Additional reporting |
| --- | --- | --- |
| Eco | Minimal overhead | Local CLI reuses native plans; Web Chat observes activity only |
| **Balanced (recommended)** | Development, research and other multi-step work | Initial plan, major milestone changes, final report |
| Detailed | Batches with meaningful verified counts | More frequent count or status changes |

**Illustrative overhead estimate:** our deterministic benchmark uses 10 tasks with five verified units each. It measures compact JSON report arguments; the token column is a rough example using 3–4 UTF-8 bytes per token, not an actual model tokenizer result.

| Reporting strategy | Reports | Argument bytes | Approx. argument tokens only | Payload reduction |
| --- | ---: | ---: | ---: | ---: |
| Full snapshots (comparison) | 53 | 49,029 | 12,257–16,343 | — |
| Detailed deltas | 52 | 13,866 | 3,467–4,622 | 71.7% |
| **Balanced deltas** | **12** | **4,222** | **1,056–1,408** | **91.4%** |
| Eco | 0 | 0 | 0 | No extra report |

These figures exclude tool schemas, result tokens, repeated conversation context, caching and ordinary AI work. Tokenization varies by language/model, and native CLI plan reuse is not measured by this Web benchmark. The zero means no extra report arguments, not free AI usage. Simple questions do not need additional reports. [Benchmark and real-model A/B method](docs/token-efficiency.en.md).

## Privacy & security

**Your credentials stay under your control.** There is no project-maintainer account, and no need to send your ChatGPT password, OpenAI API key or Tunnel runtime key to this repository or its author.

- **Local Codex:** the footer and floating panel read local session information and local progress reports.
- **Web Chat:** the browser observes the composer and visible controls, not chat history or cookies. Reported task titles and counts go through your own paired relay; avoid sensitive task names. Task snapshots are temporary and in memory, expiring after 24 hours without a report or on relay restart. Native recovery stores only encrypted, authenticated binding digests locally.
- **Tunnel:** if you use the Windows manager, enter your own runtime API key locally. Windows DPAPI protects the saved credential for your user, and it is supplied to the official Tunnel child process. The project does not need your account password or a key shared with the developer.
- **Pairing:** a conversation channel is a private capability, not your account API key. Keep it secret; the documentation screenshots hide it. Do not publish logs or expose an unprotected relay to the internet.

**Disclaimer:** myGPT Task Progress Bar is an independent community project, not an official OpenAI product. Your ChatGPT/Codex subscriptions, account permissions, API/tunnel access and organization policies are your responsibility. Custom MCP write access and host UI support vary by account. The project does not promise lower bills or subscription usage, exact completion-time predictions, universal host compatibility or uninterrupted operation. Use previews and self-hosted services at your own discretion.


## More

### Composer progress component

For a local browser preview of a Codex conversation, run `node composer-preview.mjs YOUR_LOCAL_THREAD_ID` and open its loopback URL. The preview also lets you choose a reporting mode. [Local preview guide](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.en.md#local-browser-preview).

### Documentation & support

[Local reporting](REPORTING.md#english) · [CLI provider details](docs/combined-statusline.md) · [Web developer reference, release notes and tests](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/web-development.en.md) · [Issues](https://github.com/elvis-ntu/codex-task-progres/issues)

Inspired by [Claude Code Task Progress](https://github.com/elvis-ntu/claude-code-task-progress).


**Relay v0.4.9-experimental (2026-12-03):** additional sandbox-tested recovery fixes. A missing in-memory baseline after a mid-turn relay crash now returns actionable RECOVERY_REQUIRED instructions; the reporter must resend the full verified plan with the same turn ID and sequence zero. Unacknowledged offers permit a new link request on a later report after 90 seconds; a terminal report also requests linking if no offer is active. No task content is saved to disk. Update the existing checkout and restart managed services when idle; refresh the MCP tool definition if needed. At this historical Relay release, the browser extension was v0.4.7. See [sandbox verification](docs/sandbox-recovery-verification.md) for actual test commands and limitations.

**Acceptance:** On December 2 a real new Edge conversation showed 3/3 and 100%. On December 3, v0.4.9 saved a verified binding before reboot; after the reported Windows reboot, all four same-conversation MCP reports returned OK without another connect call. This supports automatic link/report recovery in that environment. The post-reboot panel rendering and a fresh conversation after reboot remain unverified. Native Session remains a preview; the Windows desktop panel is not an official native sidebar. [Windows deployment and recovery evidence](docs/windows-deployment-verification.md).

**Installed Chromium acceptance:** extension v0.4.10 packages its service-worker module graph under a content-addressed filename; Relay remains v0.4.10-experimental. Both the original v0.4.9 and v0.4.10 candidate passed the real installed-browser scenario when Chrome's extension manager explicitly reloaded the package before reloading the chat page. This is prevention of stale worker code, not proof that stale code was the sole cause of the earlier user's failure. The new browser acceptance suite uses actual popup actions, real Native Messaging (Linux fixture host), production MCP HTTP relay and widget, and a synthetic ChatGPT page. See [browser acceptance evidence](docs/installed-browser-verification.md).

**Settings recovery (introduced in v0.4.11):** An enabled Native Session with a missing/rejected credential can recover through the previously authorized local host when the original reader identity and permissions remain intact; automatic recovery does not overwrite saved settings. For a previously disabled local profile, select Balanced or Detailed; an enabled legacy profile can explicitly select Native under Advanced settings. Per-chat overrides and opt-outs are respected. The panel identifies pairing failures. The current Relay uses the unified product version. [Verification evidence](docs/native-settings-recovery-verification.md).
