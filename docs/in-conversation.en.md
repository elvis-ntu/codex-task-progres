# Install Task Progress for Codex

[Product overview](../README.md) · English · [繁體中文](in-conversation.md)

Use the CLI footer if you work in a terminal, or the floating Windows panel if you prefer the desktop app. Both read local Codex session information and can show progress without a separate cloud relay.

## Codex CLI and desktop

| Edition | What you need | Where you see progress |
| --- | --- | --- |
| CLI footer (plugin v0.4.0) | Codex CLI 0.171.0+, Node.js 20.12+, Git or a source ZIP | Under the terminal prompt |
| Windows floating panel | Windows PowerShell 5.1, Node.js 20.12+, local Codex session logs | A separate movable window, optionally following Codex |

Download the [main source ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip) and extract it to a permanent location, or run:

```powershell
git clone --branch main https://github.com/elvis-ntu/codex-task-progres.git
cd codex-task-progres
```

### CLI setup

![Codex CLI footer](cli-footer.png)

In a regular terminal (not in the Codex chat input), run these PowerShell commands from the permanent checkout:

```powershell
$progressRoot = (Get-Location).Path
codex plugin marketplace add $progressRoot
codex plugin add task-progress@codex-task-progress
codex mcp add task-progress -- node (Join-Path $progressRoot 'statusline.mjs')
codex features enable tui_extensions_statusline
```

Restart Codex. Enter `/statusline`, choose **Choose a status line provider**, then select **Task Progress**. The provider choice is saved.

On macOS/Linux with a compatible Codex CLI, the corresponding shell commands are:

```bash
progress_root="$(pwd)"
codex plugin marketplace add "$progress_root"
codex plugin add task-progress@codex-task-progress
codex mcp add task-progress -- node "$progress_root/statusline.mjs"
codex features enable tui_extensions_statusline
```

Use [the reporting setup](../REPORTING.md#english) to enable Balanced reporting across new local conversations by adding guidance to your user `AGENTS.md`. If native `update_plan` is unavailable, the registered local MCP provides `set_tasks`. You do not need a ChatGPT custom cloud plugin or runtime API key for the CLI footer.

The timer, reported task counts and supported native statusline fields (model, context, quota, tokens, Git branch when available) share the footer. Codex controls available rows; some task details can be clipped. Optional compact mode: set `CODEX_TASK_PROGRESS_LAYOUT = "compact"` inside the existing `[mcp_servers.task-progress.env]` table in the Codex config. Do not overwrite the rest of the config. To return to the native-only footer, select the default status line provider.

If a custom `CODEX_HOME` is in use, pass the environment setting to the existing MCP registration as described in [combined-statusline details](combined-statusline.md) and make sure the reporter and preview use the same local sessions.

### Windows floating panel

![Windows floating progress window](windows-progress.png)

From the checkout, double-click `Start-Codex-Progress.cmd` or run:

```powershell
# See a sample before connecting it to real local work.
.\Start-Codex-Progress.cmd -Demo

# Close the demo and launch the actual watcher.
.\Start-Codex-Progress.cmd
```

Open Codex and start a multi-step local task. The window follows the most recent active local conversation; use its selector to track a particular conversation. Enable **跟隨視窗** (Follow window) to attach to a selected window, and move the panel to the position you prefer. Toggle **置頂** to keep it on top. The window hides when the followed target is minimized or not active, and remembers spacing; reselect the target after restarting.

The panel shows timers, reported progress, task state and an estimated remaining time when enough timed tasks are available. It does not install into the native ChatGPT desktop composer. A cloud-only turn without a corresponding local session log cannot be tracked by this watcher.

## Local browser preview

<img src="composer-preview.en.png" width="360" alt="Local Codex preview showing completed tasks and reported usage">

The local preview tracks a chosen conversation's local events; it is not the Chrome/Edge extension.

```bash
node composer-preview.mjs YOUR_LOCAL_THREAD_ID
```

Replace the ID with the desired local Codex thread UUID, then open the printed loopback URL. Select Eco, Balanced or Detailed under the reporting mode control. To apply that selection to future local work, use [the user AGENTS.md instructions](../REPORTING.md#english). Recorded context and quota values update when Codex reports them.

## Update and troubleshoot

If already installed, close Codex, update the **same registered checkout**, run the CLI tests, and restart Codex.

```bash
git pull --ff-only
npm run test:cli
```

Keep the existing provider selection. [Safe upgrade instructions and display limits](combined-statusline.md#upgrade--更新) include steps to locate a Windows registration. Check local modifications before pulling; do not delete a working checkout.

| Symptom | Solution |
| --- | --- |
| CLI shows only a native task count | Select the Task Progress provider in `/statusline` and confirm the feature and MCP registration |
| Timer works, no task list | Load the reporting guidance; use native plan or the local `set_tasks` fallback |
| Footer text is clipped | Expand the terminal or select compact mode |
| Floating launcher closes | Check Node.js on PATH; run the demo from a terminal to see the error |
| Wrong conversation | Choose its thread in the Windows panel; make sure the local session is available |
| No native plan tool | [CLI fallback guide](cli-fallback.md) |

The local watcher reads `CODEX_HOME/sessions` (default `~/.codex/sessions`). Explicit shell reports live in the local checkout's `.reports/` directory. Keep those records private; do not upload conversation logs.

## Persistent web panel and Token efficiency

For actual ChatGPT in Chrome/Edge, use the separate [v0.3.5 web installation guide](https://github.com/elvis-ntu/codex-task-progres/blob/windows/live-autostart-20261202/docs/web-persistent-progress.en.md). The main checkout contains the older v0.2.0 extension, not the Windows login manager or global automatic pairing. See [reporting modes and payload benchmark](token-efficiency.en.md).

## Optional inline Candy cards

The optional card is an explicitly requested snapshot inside a conversation, not a persistent footer. To see a local demo:

```bash
npm ci
npm run card
```

Open `http://127.0.0.1:8787/demo`. The server also provides a snapshot MCP at `/mcp`. To register it locally in Codex (PowerShell):

```powershell
codex mcp add task-progress-card -- node (Join-Path (Get-Location).Path 'card-server.mjs') --stdio
```

Cloud ChatGPT requires a reachable secured HTTPS endpoint or authorized tunnel and account/workspace permission. For custom MCP connection, follow [OpenAI's instructions](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt). The snapshot server advertises `show_task_progress`, not the live panel's `report_task_progress`. If you have an existing HTTPS MCP endpoint and an eligible plugin upload workflow, `python package-plugin.py --mcp-url https://YOUR_HOST/mcp` creates `dist/task-progress-connected.zip`; it packages the connection, not a deployment. `python package-plugin.py` packages the skill only. `npm run build:site` builds the snapshot-card server for a separately configured Sites deployment.

Real in-chat card rendering depends on host support; do not treat a successful local demo as native ChatGPT verification. For an iPhone-oriented live viewer, see the [mobile guide](https://github.com/elvis-ntu/codex-task-progres/blob/codex/iphone-progress/docs/mobile-progress.en.md).

## Developer reference

[Combined statusline](combined-statusline.md) · [Platform compatibility research](platform-research.md) · [Reporting protocol](../REPORTING.md) · [Token efficiency](token-efficiency.en.md). Use `npm test` for the branch's tests and `npm run test:cli` for the local provider. Local tests do not consume model calls or establish visual acceptance in every host.
