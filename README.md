# Task Progress

**See what your AI is doing. Right where you work.**

**Latest: Web Chat v0.4.8 + Relay v0.4.9-experimental — one main-branch installation** · [Legacy v0.3.7 (historical)](https://github.com/elvis-ntu/codex-task-progres/tree/03f4a20457d2d2a5e74b67d963eccfeec94b5936) · [Web Chat FAQ](docs/web-chat-faq.en.md)


[繁體中文](README.zh-TW.md) · [Install & update](#install--update) · [Features](#platform-setup--features) · [Token usage](#token-usage) · [Privacy](#privacy--security)

Whether you code in a terminal, work in the Codex desktop app, or run a long ChatGPT task in your browser, Task Progress keeps milestones, progress bars and elapsed time in view. No more asking the AI how far it has got.

<p align="center"><a href="docs/product/platforms.webp"><img src="docs/product/platforms.webp" alt="Task Progress supports CLI, Desktop and Web Chat" width="760"></a></p>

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
| **Unified source — all platforms** | CLI v0.4.0, Windows floating panel and login manager, Chrome/Edge Native Session v0.4.8 preview | [Source ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip) · [Main branch](https://github.com/elvis-ntu/codex-task-progres/tree/main) |

Install [Node.js](https://nodejs.org/) 20.12+ and [Git](https://git-scm.com/) if using Git. Keep one checkout in a permanent folder. To get the all-platform version on a new machine:

```powershell
git clone --branch main https://github.com/elvis-ntu/codex-task-progres.git task-progress
cd task-progress
```

Alternatively, extract the matching ZIP and open a terminal in that folder. Then set up only the surfaces you want below. There is no paid hosted Task Progress account to create.

### Update an existing installation

Run these commands inside your existing clean Git checkout, not a second copy. Existing Native Session preview users can migrate to main without reinstalling or pairing again. Check `git status --short` and preserve any local edits first:

```powershell
# Get updates without overwriting local changes.
git fetch origin
git switch main
git pull --ff-only
# Rebuild the browser extension if you use Web Chat.
npm run build:web-extension
```

Restart Codex to reload its provider. Restart the Windows floating panel. In Chrome/Edge, reload the same unpacked extension and refresh ChatGPT. To update the Windows tray and launcher icons, run `.\Install-AutoStart.cmd` while idle; existing valid settings and credentials are reused. For later relay-only changes, restart managed services from the tray. Keeping the same checkout and browser extension preserves existing registrations and ordinary pairing settings. If dependencies changed, run `npm ci` first; review local edits before pulling.

**Relay v0.4.8-experimental (December 3, 2026):** fixes a reproducible loss of Native Session reader bindings on relay restart. Existing managed Windows installations automatically save authenticated encrypted binding digests under `%LOCALAPPDATA%\CodexTaskProgressLive\native-bindings.v1` using the existing installation key. Update the same checkout and restart managed services while idle. The first successful native handshake after this update creates the recovery file; subsequent restarts can restore an unexpired matching session. New or rotated sessions require a fresh authorized claim, and active bindings or different owners cannot be replaced. No task rows, prompts, raw identifiers or claim tickets are saved. The browser extension remains v0.4.7. Focused Node/loopback tests passed; full Windows/Edge reboot acceptance remains pending.

ZIP users can download the main branch ZIP again and update the existing installation folder while preserving settings and local records. Do not remove a working extension just to upgrade it.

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

Restart Codex. Enter `/statusline`, choose **Choose a status line provider**, and select **Task Progress**. Configure your user `AGENTS.md` using [reporting setup](REPORTING.md#english) so future local conversations reuse native plans or report verified milestones. The footer's available rows are controlled by Codex; a compact mode is available for narrow terminals.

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

**Native Session (preview v0.4.8):** configure once, without pasting pairing instructions or keys into regular new chats. On December 2, 2026 a real fresh Edge window/conversation displayed a successful connection, 3/3 tasks, individual times and 100% terminal state (11 seconds). This capture predates the later Windows reboot check. ChatGPT still controls MCP availability and invocation on each turn; multi-turn and parallel-conversation isolation require further acceptance.

**Setup:** build and load the extension, install the relay with your own Secure MCP Tunnel, run Enable-NativeSession.cmd, then connect local Native Session in the popup. Check the two new MCP tools. After one-time setup, make normal requests; use @ to select Task Progress Live when the host requires it. Eco can be timer-only; Native Session supports local Balanced mode.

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

**Disclaimer:** Task Progress is an independent community project, not an official OpenAI product. Your ChatGPT/Codex subscriptions, account permissions, API/tunnel access and organization policies are your responsibility. Custom MCP write access and host UI support vary by account. The project does not promise lower bills or subscription usage, exact completion-time predictions, universal host compatibility or uninterrupted operation. Use previews and self-hosted services at your own discretion.

**December 3, 2026 — Windows deployment and recovery:** the tested Relay remains v0.4.9-experimental; extension v0.4.8 adds explicit Relay version and recovery diagnostics. The observed installation was initially running a different, older checkout (v0.4.2). After moving to the updated checkout, Windows denied a schedule write with HRESULT 0x80070005; the previous installer printed success anyway. Updating the existing scheduled action under the same elevated Windows account corrected the registered path. Before reboot, health reported v0.4.9 and recovery changed from empty to ready after a real native handshake. After the reported reboot, four same-conversation MCP reports (sequence 0–3) returned OK, with no connect call. This verifies same-conversation report/link recovery in that environment, not visual rendering or every fresh conversation. See [deployment verification](docs/windows-deployment-verification.md).

## More

### Composer progress component

For a local browser preview of a Codex conversation, run `node composer-preview.mjs YOUR_LOCAL_THREAD_ID` and open its loopback URL. The preview also lets you choose a reporting mode. [Local preview guide](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.en.md#local-browser-preview).

### Documentation & support

[Local reporting](REPORTING.md#english) · [CLI provider details](docs/combined-statusline.md) · [Web developer reference, release notes and tests](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/web-development.en.md) · [Issues](https://github.com/elvis-ntu/codex-task-progres/issues)

Inspired by [Claude Code Task Progress](https://github.com/elvis-ntu/claude-code-task-progress).


**Relay v0.4.9-experimental (2026-12-03):** additional sandbox-tested recovery fixes. A missing in-memory baseline after a mid-turn relay crash now returns actionable RECOVERY_REQUIRED instructions; the reporter must resend the full verified plan with the same turn ID and sequence zero. Unacknowledged offers permit a new link request on a later report after 90 seconds; a terminal report also requests linking if no offer is active. No task content is saved to disk. Update the existing checkout and restart managed services when idle; refresh the MCP tool definition if needed. Browser extension stays v0.4.7. See [sandbox verification](docs/sandbox-recovery-verification.md) for actual test commands and limitations.


### Safe updates for an existing managed Windows Git installation

Review local edits in the installed checkout with `git status --short`. When idle, run `git pull --ff-only`, then `.\Update-Live.ps1` only after pull succeeds. It verifies checkout/schedule/configuration paths, branch, clean worktree, tests and the running Relay version, stopping on failures. **Routine updates need no task registration or new key.** Reload the same installed extension (v0.4.8) and refresh ChatGPT. Run `.\Check-Connection.ps1`: `CheckoutMatchesConfiguration`, `ScheduleMatchesConfiguration` and `RelayVersionMatches` should all be True. Only an intentional installation move needs `.\Install-AutoStart.ps1` in the new checkout; on 0x80070005 use authorized elevation under the same Windows account, or contact your administrator if policy forbids it. Do not delete the existing task or reset credentials.


**December 3, 2026 — Windows deployment and recovery:** the tested Relay remains v0.4.9-experimental; extension v0.4.8 adds explicit Relay version and recovery diagnostics. The observed installation was initially running a different, older checkout (v0.4.2). After moving to the updated checkout, Windows denied a schedule write with HRESULT 0x80070005; the previous installer printed success anyway. Updating the existing scheduled action under the same elevated Windows account corrected the registered path. Before reboot, health reported v0.4.9 and recovery changed from empty to ready after a real native handshake. After the reported reboot, four same-conversation MCP reports (sequence 0–3) returned OK, with no connect call. This verifies same-conversation report/link recovery in that environment, not visual rendering or every fresh conversation. See [deployment verification](docs/windows-deployment-verification.md).
