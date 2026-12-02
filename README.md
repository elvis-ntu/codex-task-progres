# Task Progress

> **New Web Chat mode (Native Session preview v0.4.6):** On December 2, 2026 a real fresh Edge window/conversation paired without pasted setup or keys. Includes transparent rounded PNGs, matching Windows tray icons and bilingual FAQs. See the [preview README](https://github.com/elvis-ntu/codex-task-progres/blob/experimental/native-session-pairing/README.md), [installation guide](https://github.com/elvis-ntu/codex-task-progres/blob/experimental/native-session-pairing/docs/web-persistent-progress.en.md) or [Web Chat FAQ](https://github.com/elvis-ntu/codex-task-progres/blob/experimental/native-session-pairing/docs/web-chat-faq.en.md). This main branch retains the legacy v0.3.7 Web Chat implementation; multi-turn and parallel-chat acceptance are still pending.

**See what your AI is doing. Right where you work.**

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
<td align="center" valign="top"><a href="docs/windows-progress.png"><img src="docs/windows-progress.png" alt="Windows floating progress panel alongside Codex" width="300"></a></td>
<td align="center" valign="top"><a href="docs/product/web-progress.en.png"><img src="docs/product/web-progress.en.png" alt="ChatGPT web progress panel showing four completed tasks in 7m14s" width="300"></a></td>
</tr>
<tr>
<td align="center">Integrated terminal footer</td>
<td align="center">Movable companion panel</td>
<td align="center">Persistent panel above the composer</td>
</tr>
</table>

*Click a screenshot to enlarge. The Web Chat image is localized into English from an actual v0.3.5 user screenshot; the desktop screenshot shows the available Windows companion panel, not a native sidebar.*

**One project. Three workspaces.** The Web preview checkout also contains the CLI plugin and Windows desktop panel, so you can install and use all three on the same computer. Each surface tracks its own supported task source; this is not a promise that one chat's progress is automatically synchronized across every host.

## Install & update

### Download

| Package | Included | Download |
| --- | --- | --- |
| **Unified source — all platforms** | CLI v0.4.0, Windows floating panel and login manager, Chrome/Edge v0.3.7 | [Source ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip) · [Main branch](https://github.com/elvis-ntu/codex-task-progres/tree/main) |

Install [Node.js](https://nodejs.org/) 20.12+ and [Git](https://git-scm.com/) if using Git. Keep one checkout in a permanent folder. To get the all-platform preview on a new machine:

```powershell
git clone --branch main https://github.com/elvis-ntu/codex-task-progres.git task-progress
cd task-progress
```

Alternatively, extract the matching ZIP and open a terminal in that folder. Then set up only the surfaces you want below. There is no paid hosted Task Progress account to create.

### Update an existing installation

Run these commands inside your existing clean Git checkout, not a second copy:

```powershell
# Get updates without overwriting local changes.
git pull --ff-only
# Rebuild the browser extension if you use Web Chat.
npm run build:web-extension
```

Restart Codex to reload its provider. Restart the Windows floating panel. In Chrome/Edge, reload the same unpacked extension and refresh ChatGPT. For the new silent Windows launcher, run `.\Install-AutoStart.cmd` once after updating; existing credentials are reused. For later relay-only changes, restart managed services from the tray. Keeping the same checkout and browser extension preserves existing registrations and ordinary pairing settings. If dependencies changed, run `npm ci` first; review local edits before pulling.

ZIP users can download the main source ZIP again and update the existing installation folder while preserving settings and local records. Do not remove a working extension just to upgrade it.

[Full local Codex guide](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.en.md) · [Full Web Chat guide](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/web-persistent-progress.en.md)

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

<img src="docs/windows-progress.png" alt="Windows companion panel showing task progress and an estimated time" width="480">

Use a movable Windows progress window, pin it on top, or let it follow a selected Codex window. It tracks local Codex session logs, displays milestones, timing and available counts, and can estimate remaining time from completed task timings. The estimate is not a guarantee.

Requires Windows PowerShell 5.1 and Node.js 20.12+. Double-click `Start-Codex-Progress.cmd`, or run:

```powershell
# Preview the interface with sample tasks.
.\Start-Codex-Progress.cmd -Demo
# Close the demo, then start tracking local work.
.\Start-Codex-Progress.cmd
```

Choose the local conversation or use the most recently active one. Select Follow window to attach the panel beside Codex. This is a companion window; the official desktop app's native sidebar is not replaced. Cloud-only conversations without a local Codex session log are not tracked by this edition.

[Complete Windows panel guide](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.en.md#windows-floating-panel)

### 3. ChatGPT Web Chat — live progress above your message box

<a href="docs/product/web-progress.en.png"><img src="docs/product/web-progress.en.png" alt="Live Web Chat panel: four tasks complete, elapsed time and individual progress bars" width="920"></a>

*Actual v0.3.5 completed-turn data, with English labels localized for this README.*

Follow an AI task without scrolling away from the conversation. The panel shows aligned bars, an activity indicator when precise counts are unknown, elapsed time, completed milestones and the final result. New sends reset the previous turn. The extension can remember global pairing preferences and prepare a reporting instruction for a new conversation; it never sends a message on your behalf.

**Step A — Install the extension.** From the all-platform preview checkout:

```powershell
npm run build:web-extension
```

Open `edge://extensions` or `chrome://extensions`, enable Developer mode where your browser policy permits, and **Load unpacked** the generated `dist/web-extension` folder. Pin the extension and refresh ChatGPT.

**Step B — Choose timer-only or full progress.** For Eco, select the mode and save global settings: no relay, Tunnel or MCP is needed. Balanced and Detailed need the live relay, a secure connection to ChatGPT and custom MCP write permission.

On Windows, first obtain your own authorized Tunnel ID, runtime API key and official Tunnel Client. From the checkout, run:

```powershell
.\Install-AutoStart.cmd
.\Check-Connection.ps1
```

The manager installs missing dependencies, sets up login startup, and supervises the local relay and tunnel. Check Relay, TunnelHealth, TunnelReady and AutoStart. Local health alone does not prove a ChatGPT MCP session. See the [step-by-step Tunnel and API setup](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/web-persistent-progress.en.md) and [OpenAI's custom MCP guide](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt).

**Silent startup & connection status**

<table>
<tr><th>Background startup</th><th>Custom system tray icons</th></tr>
<tr>
<td align="center" valign="middle"><a href="docs/product/silent-startup.webp"><img src="docs/product/silent-startup.webp" alt="Illustration of a Windows desktop with only the Task Progress tray icon visible" width="295"></a></td>
<td align="center" valign="middle"><a href="docs/product/tray-states.en.webp"><img src="docs/product/tray-states.en.webp" alt="Green: connected, Relay and Tunnel ready. Amber: waiting for connection, starting up or connection issue." width="470"></a></td>
</tr>
</table>

The login task uses a GUI launcher designed to avoid opening a console. The custom tray icon indicates local service readiness: green means the Relay and Tunnel are ready; amber means starting, waiting or a connection issue. Right-click the icon for connection diagnostics and service controls. This is a design illustration, not a recorded Windows reboot test; the icon does not represent AI task completion or prove the ChatGPT MCP session is connected.

**Step C — Pair ChatGPT.** Create or select Task Progress Live in your authorized ChatGPT workspace; confirm it exposes `report_task_progress`. In the extension, enable global auto-pairing, select Balanced, enter the local service URL `http://127.0.0.1:8789`, and save. Save the global setup once, then send the visible prepared reporting setup with your normal request when the MCP tool is available.

<table>
<tr><th>Global settings & connection diagnostics</th><th>Per-conversation controls</th></tr>
<tr><td align="center" valign="top"><a href="docs/product/web-settings.en.png"><img src="docs/product/web-settings.en.png" alt="English-localized global settings and healthy relay diagnostics" width="360"></a></td>
<td align="center" valign="top"><a href="docs/product/web-conversation.en.png"><img src="docs/product/web-conversation.en.png" alt="English-localized conversation controls; private pairing details redacted" width="360"></a></td></tr>
</table>

*English-localized documentation images from the v0.3.5 settings screenshots. Pairing details are redacted; the current extension popup itself uses Traditional Chinese labels.*

Windows login management keeps the relay and tunnel running while you are logged in and supports supervised recovery. Browser settings persist across ordinary restarts. New regular conversations can prepare a channel before a conversation ID is assigned; any required host tool selection remains under user control. Reboot/watchdog acceptance is separate from ordinary live reporting.

**[Full Web Chat installation, MCP and API setup, automatic startup, update and troubleshooting →](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/web-persistent-progress.en.md)**

### New conversations: automatic setup and idle protection (v0.3.7)

Enable global auto-pairing, automatic preparation, and opt in to visible attachment while typing; save once. A regular new chat prepares an isolated channel locally, then attaches the visible setup to actual plain-text input on typing, paste or IME completion. No separate setup message is required. Existing consent is preserved; the extension never submits, intercepts sends, or selects the host tool. The local timer remains the fallback if the tool is unavailable or preparation is too late. Temporary chats and unsupported routes are excluded.

**Idle protection:** When the host stop control remains absent for 2.5 seconds while the relay still reports running, the panel freezes the last confirmed snapshot and displays Interrupted, without inventing task completion. A late terminal report is still accepted. This depends on host DOM observations; real Edge/Chrome first-turn and cancellation acceptance remain pending.

**Limit:** This removes manual copying, not the visible setup text; ChatGPT may still require the MCP plugin to be available or selected.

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
- **Web Chat:** the browser observes the composer and visible controls, not chat history or cookies. Reported task titles and counts go through your own paired relay; avoid sensitive task names. State is temporary and in memory, expiring after 24 hours without a report or on relay restart.
- **Tunnel:** if you use the Windows manager, enter your own runtime API key locally. Windows DPAPI protects the saved credential for your user, and it is supplied to the official Tunnel child process. The project does not need your account password or a key shared with the developer.
- **Pairing:** a conversation channel is a private capability, not your account API key. Keep it secret; the documentation screenshots hide it. Do not publish logs or expose an unprotected relay to the internet.

**Disclaimer:** Task Progress is an independent community project, not an official OpenAI product. Your ChatGPT/Codex subscriptions, account permissions, API/tunnel access and organization policies are your responsibility. Custom MCP write access and host UI support vary by account. The project does not promise lower bills or subscription usage, exact completion-time predictions, universal host compatibility or uninterrupted operation. Use previews and self-hosted services at your own discretion.

The provided Web Chat screenshot verifies real v0.3.5 live output in one user's setup; it does not establish every browser layout, reboot, watchdog or new-conversation test. The Windows desktop view is not a native sidebar. No release-store or one-click cloud installation is implied.

## More

### Composer progress component

For a local browser preview of a Codex conversation, run `node composer-preview.mjs YOUR_LOCAL_THREAD_ID` and open its loopback URL. The preview also lets you choose a reporting mode. [Local preview guide](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.en.md#local-browser-preview).

### Documentation & support

[Local reporting](REPORTING.md#english) · [CLI provider details](docs/combined-statusline.md) · [Web developer reference, release notes and tests](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/web-development.en.md) · [Issues](https://github.com/elvis-ntu/codex-task-progres/issues)

Inspired by [Claude Code Task Progress](https://github.com/elvis-ntu/claude-code-task-progress).
