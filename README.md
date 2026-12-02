# Task Progress for Codex & ChatGPT

**Know what your AI is doing — without asking “how far along are you?”**

English · [繁體中文](README.zh-TW.md)

Task Progress turns long AI sessions into visible work: a live timer, a checklist of milestones, individual task bars and a clear record of what finished. Keep progress next to your input instead of scrolling through messages or opening another chat.

![Task Progress in the Codex CLI: task completion, elapsed time and existing status information](docs/cli-footer.png)

*Codex CLI footer with the existing model, context and usage information alongside task progress.*

## Choose your version

| I use… | What I get | Install |
| --- | --- | --- |
| **ChatGPT in Chrome / Edge** | Persistent panel above the message box, live progress, automatic pairing, Windows login manager | **[Web v0.3.5 preview — setup guide](https://github.com/elvis-ntu/codex-task-progres/blob/windows/live-autostart-20261202/docs/web-persistent-progress.en.md)** · [Source ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/windows/live-autostart-20261202.zip) |
| **Codex CLI** | Task progress below the prompt, timers and selected native statusline information | **[CLI plugin v0.4.0 — setup guide](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.en.md#cli-setup)** · [Source ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip) |
| **Codex desktop on Windows** | A movable progress window that can follow a local Codex session | **[Windows floating panel — setup guide](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.en.md#windows-floating-panel)** · [Source ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip) |
| **iPhone / Safari** | Private responsive progress page, optional live card in supported ChatGPT hosts | **[Mobile preview — setup guide](https://github.com/elvis-ntu/codex-task-progres/blob/codex/iphone-progress/docs/mobile-progress.en.md)** · [Source ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/codex/iphone-progress.zip) |

**Start with the version you actually need.** The CLI and Windows floating panel work with local Codex sessions. The web and mobile previews are separate development branches, not features included in the main download. They are self-hosted previews, not official store releases.

## What makes Task Progress useful?

- **See the current task.** Follow milestones, verified counts and elapsed time during research, coding, testing and other multi-step work.
- **Keep progress in sight.** The web panel sits above the composer; the CLI footer stays below the prompt. The Windows panel can follow a selected window.
- **Trust the numbers.** Green means reported complete. A running web task with unknown total has a moving amber indicator, not a guessed percentage. The overall web bar can show the explicitly labeled ratio of completed tasks.
- **Start fresh each turn.** A new send resets the web panel; the finished turn remains visible until then. The CLI tracks local turn boundaries.
- **Control reporting overhead.** Choose timer-only/native-plan Eco, milestone-based Balanced, or more detailed verified updates. Drawing and polling do not call the AI model.
- **Less daily setup on Windows.** The web preview provides login startup, tray controls, DPAPI-encrypted runtime credentials and service restart supervision. Browser global settings persist across ordinary restarts.

## ChatGPT web — get started

The v0.3.5 Chrome/Edge preview keeps a single panel near the input. It supports aligned task bars, activity indicators, a final summary and separate channels for each conversation.

**Just want a timer?** Start with Eco. It needs no server, Tunnel, or ChatGPT MCP plugin.

```powershell
git clone --branch windows/live-autostart-20261202 https://github.com/elvis-ntu/codex-task-progres.git task-progress-live
cd task-progress-live
npm run build:web-extension
```

Open `edge://extensions` or `chrome://extensions`, enable Developer mode where permitted, and load the generated `dist/web-extension` folder. Pin the extension, open ChatGPT, choose Eco and save global settings.

**Want task-by-task updates?** Choose Balanced. On Windows, the installer manages the local live relay and OpenAI Secure MCP Tunnel at login:

```powershell
.\Install-AutoStart.cmd
.\Check-Connection.ps1
```

Before running it, obtain an authorized Tunnel ID, runtime API key, and the official Tunnel Client. Then connect Task Progress Live in ChatGPT and save the browser's global settings. Full reporting requires a workspace that permits custom MCP write tools. The installer does not create the OpenAI credentials or ChatGPT plugin for you. New conversations need an ID and a reviewed first reporting instruction; the extension never sends messages on your behalf.

**[Follow the complete web installation guide →](https://github.com/elvis-ntu/codex-task-progres/blob/windows/live-autostart-20261202/docs/web-persistent-progress.en.md)**

## Codex CLI — get started

Requires Codex CLI 0.171.0+ and Node.js 20.12+. From a permanent checkout of `main`, run in PowerShell:

```powershell
git clone --branch main https://github.com/elvis-ntu/codex-task-progres.git
cd codex-task-progres
$progressRoot = (Get-Location).Path
codex plugin marketplace add $progressRoot
codex plugin add task-progress@codex-task-progress
codex mcp add task-progress -- node (Join-Path $progressRoot 'statusline.mjs')
codex features enable tui_extensions_statusline
```

Restart Codex, enter `/statusline`, choose the provider picker and select **Task Progress**. [Enable reporting in new conversations](REPORTING.md#english) using your user AGENTS.md. No cloud relay or Tunnel key is required for this local edition.

**[CLI setup for Windows/macOS/Linux, upgrade and help →](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.en.md)**

## Windows desktop progress window

<img src="docs/windows-progress.png" width="440" alt="Windows floating panel with live tasks, elapsed time and an estimated remaining time">

For local Codex desktop work, use the separate movable panel. From the main checkout on Windows, double-click `Start-Codex-Progress.cmd`. To try a sample first, run `.\Start-Codex-Progress.cmd -Demo`. Requires Windows PowerShell 5.1 and Node.js 20.12+.

**[Install and use the Windows panel →](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.en.md#windows-floating-panel)**

## iPhone — check progress away from the desk

<img src="https://github.com/elvis-ntu/codex-task-progres/blob/codex/iphone-progress/docs/mobile-progress.en.png?raw=true" width="340" alt="English mobile progress viewer from the iPhone-oriented WebKit test">

The mobile preview provides a responsive Safari page and private read-only links; a compatible ChatGPT host may also open one live MCP Apps card. It needs a separately deployed reachable HTTPS relay from the mobile branch. It is not an iOS app or native composer integration; physical iPhone and hosted-service acceptance are pending.

**[Set up the mobile preview →](https://github.com/elvis-ntu/codex-task-progres/blob/codex/iphone-progress/docs/mobile-progress.en.md)**

## Choose how often to report

| Mode | Best for | Behavior |
| --- | --- | --- |
| Eco | Minimal overhead | Local Codex reuses its native plan; web shows observed activity only, without remote polling |
| **Balanced** (recommended) | Most multi-step tasks | Initial list, major milestones, final update |
| Detailed | Long verifiable batches | More frequent verified count or status changes |

A simple question needs no extra progress report. The model's reporting calls may consume tokens; timers, drawing and polling do not. See [reporting setup](REPORTING.md#english) and the [payload benchmark](docs/token-efficiency.en.md) for measurements, not claims of subscription savings.

## Composer progress component

Want a read-only view of a local Codex thread rather than the ChatGPT web extension? Run `node composer-preview.mjs YOUR_LOCAL_THREAD_ID`, open its printed loopback URL, and select a reporting mode. [Local preview guide](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.en.md#local-browser-preview).

## Help and project status

- **Web:** [installation, MCP/Tunnel setup, update, removal and troubleshooting](https://github.com/elvis-ntu/codex-task-progres/blob/windows/live-autostart-20261202/docs/web-persistent-progress.en.md).
- **Local Codex:** [installation and troubleshooting](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.en.md) · [reporting instructions](REPORTING.md#english).
- **Mobile:** [deployment and pairing](https://github.com/elvis-ntu/codex-task-progres/blob/codex/iphone-progress/docs/mobile-progress.en.md).
- **Developers:** [web architecture, release notes and tests](https://github.com/elvis-ntu/codex-task-progres/blob/windows/live-autostart-20261202/docs/web-development.en.md) · [CLI details](docs/combined-statusline.md) · [mobile verification](https://github.com/elvis-ntu/codex-task-progres/blob/codex/iphone-progress/docs/mobile-verification.md).
- **Optional snapshot cards:** [local demo and connection setup](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.en.md#optional-inline-candy-cards). These scroll with the conversation and are not the persistent panel.

This is an unofficial community project. A real ChatGPT web account displayed a completed live MCP turn with v0.3.3; v0.3.5 passed local Chromium rendering checks, but full latest-version browser, reboot, watchdog and mobile device acceptance remain pending. Native desktop and iPhone composer integration is not provided. Check your account and organization policies before installing custom MCP servers or unpacked extensions.

Inspired by [Claude Code Task Progress](https://github.com/elvis-ntu/claude-code-task-progress).
