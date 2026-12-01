# Codex Task Progress

**English** · **[繁體中文](README.zh-TW.md)**

> An unofficial community project for Codex and ChatGPT.

## Progress inside the conversation

Task Progress shows verified milestones and counts while Codex or ChatGPT works. The CLI uses the original `solid` style, and the inline card uses the original glossy `candy` style. [Claude Code Task Progress](https://github.com/elvis-ntu/claude-code-task-progress)

| Surface | Where progress appears |
| --- | --- |
| Codex CLI | The custom footer stays under the prompt. It shows a live timer, a solid bar for measured progress, and task details within the space available. The built-in `/statusline task-progress` shows completed milestones. |
| ChatGPT desktop app | Local Codex shows milestones in its native task sidebar. On Windows, the separate progress window can sit above the input and follow the desktop window. |
| ChatGPT Chat or Work in a browser | Inline Candy snapshot cards are opt-in. They require a connected HTTPS MCP server and scroll with the conversation. |

## Install for your Codex user

For the custom footer, use Codex CLI 0.171.0 or newer and Node.js 20.12 or newer. Run from a checkout you intend to keep. These commands register the plugin and footer for your Codex user across repositories.

```powershell
$progressRoot = (Get-Location).Path
codex plugin marketplace add $progressRoot
codex plugin add task-progress@codex-task-progress
codex mcp add task-progress -- node (Join-Path $progressRoot 'statusline.mjs')
codex features enable tui_extensions_statusline
```

Restart Codex. In `/statusline`, select **Choose a status line provider**, then **Task Progress**. Codex saves the choice. To enable automatic milestone reporting in new local conversations, add the progress instruction to your user `AGENTS.md`. [Reporting setup](REPORTING.md) · [User-level setup details](docs/in-conversation.md#codex-cli-與桌面-app)

### What the CLI footer shows

The timer starts when Codex is working, including before a task is reported. The first row shows the elapsed time, completed milestones, the overall percentage when known, and the current or most relevant task. Additional space shows the other tasks. Each task shows its status, reported units when available, and its measured duration.

The final timer and task snapshot stay in the footer after the turn ends. A new turn in the same conversation starts fresh. `100%` requires every displayed milestone to be complete. An unknown active total leaves the overall percentage and bar blank.

Codex controls the space below the prompt. On 0.172.0, the footer supports multiple rows but can shrink to one row or be obscured by host views. The same summary works in a single row. To request summary-only output, set `CODEX_TASK_PROGRESS_LAYOUT=compact` in the existing `[mcp_servers.task-progress.env]` table and restart Codex. `node progress.mjs snapshot <thread-id>` returns the complete recorded list. [CLI behavior and verification](docs/platform-research.md#codex-cli)

Run the provider and reporter tests with `node --test progress.test.mjs`.

## Preview the Candy card

Run `npm ci` and `npm run card`, then open `http://127.0.0.1:8787/demo`. The hosted plugin backend reported an installation, while the ChatGPT web catalog returned “Plugin not found.” In-chat rendering on the web remains unverified. [Desktop and Web setup](docs/in-conversation.md#桌面與網頁的糖果卡片) · [Platform research](docs/platform-research.md)

## Windows progress window

The desktop window keeps task status, verified counts, and elapsed time visible as the chat scrolls. Position it above the composer and attach it to the Codex window. It is a separate Windows window with user-controlled placement. Codex's public plugin extensions provide conversation side panels and composer mentions. [Public extensions](https://developers.openai.com/plugins/build/extensions)

![Codex Task Progress demo on Windows. One of four tasks is complete, overall progress is 40%, and the active task is at 3 of 5 units.](docs/desktop-demo.png)

*The Windows panel in demo mode. The current interface is in Traditional Chinese.*

| In the screenshot | What it means |
| --- | --- |
| `1 / 4 項完成` · `40%` | One of four tasks is complete. The overall percentage also includes measured progress on the active task. |
| `預估剩餘 5m 30s` | Estimated time remaining, based on the duration of finished tasks. |
| `✓` · `◉` · `○` | Complete, in progress, and pending. The active task shows `3/5` units completed and `1m 25s` elapsed. |
| `處理中` · `3m 30s` | Elapsed time for the current Codex turn. The moving highlight indicates activity. |
| `置頂` | Toggle whether the panel stays above other windows. |

### Features

- Per-task progress bars, completed task count, overall percentage, elapsed times, and an estimate of the time remaining.
- A live turn timer while Codex works, including turns that have yet to report a task list.
- Automatic tracking of a recent active local conversation, with a picker to stay on one conversation when several are running.
- A fresh task list for each turn. The latest turn's results stay visible after it ends.

### Install the floating panel

Requires Windows, Windows PowerShell 5.1, and Node.js 20.12 or later on `PATH`.

Download and extract the [source ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip), or clone the repo:

```powershell
git clone https://github.com/elvis-ntu/codex-task-progres.git
cd codex-task-progres
```

Double-click `Start-Codex-Progress.cmd` in the extracted folder or clone. You can also run it from PowerShell in that folder:

```powershell
.\Start-Codex-Progress.cmd
```

1. Select **跟隨視窗** (Follow window), then switch back to Codex.
2. Drag the progress window by its title bar so its bottom edge sits above the composer. The panel follows the target window when it moves. It hides when the target is minimized or another app is active.
3. Select a conversation in the progress window if several are active. Select the target window again after restarting the panel. The saved alignment will be applied.

### Use the floating panel

#### Try the demo

```powershell
.\Start-Codex-Progress.cmd -Demo
```

The demo opens the four sample tasks shown above. Close that window and launch again without `-Demo` to follow real work.

#### Track real work

Open the panel and start a multi-step task in the Codex desktop app or local CLI. The panel follows the most recently active local turn. Use the drop-down to track a specific conversation, or pass `-ThreadId` followed by its UUID at launch.

| Source | What appears |
| --- | --- |
| Local turn events | The running timer, start/end of each turn, and interruptions. |
| Codex `update_plan`, when recorded in the local session | Task titles and statuses. An active step with a ` [done/total]` suffix also gets a counted progress bar. |
| The optional local reporter | Task titles, statuses, and explicit counts such as `3/5`. Once used in a turn, these entries drive the task list until the next turn. |

To enable counted progress across future conversations, follow the [reporting setup](REPORTING.md). The panel itself is a separate Windows window and can be placed wherever it fits your workflow.

#### How progress is calculated

Pending tasks are `0%` and completed tasks are `100%`. An active task uses its reported `done ÷ total`, capped at `99%` until Codex reports completion. If any active total is unknown, the overall bar and percentage are omitted. The panel still shows status and elapsed time. Counts move when Codex reports them. The turn timer continues between updates.

The remaining-time estimate uses the average duration of finished tasks with known timings, multiplied by the number of unfinished tasks. It first appears after a timed task completes.

### Local data

The watcher reads local Codex session logs under `$env:CODEX_HOME\sessions`, defaulting to `~/.codex/sessions`. The panel displays turn state, the project folder name, and task metadata. Explicit reports are stored on disk in `.reports/` inside the panel folder. The panel and reporter run locally without making network requests.

### Troubleshooting

- **The launcher closes without a window.** Check that `node --version` works in PowerShell. Run `powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File .\Show-Progress.ps1 -Demo` from the project folder to see startup errors.
- **The timer runs, but there are no tasks.** The current turn has yet to report a list. Ask Codex to use `update_plan` or set up the [local reporter](REPORTING.md) for counted tasks.
- **A different conversation is showing.** Choose the conversation in the drop-down. The list shows the project folder and the first eight characters of the local thread ID.
- **A remote or cloud turn is missing.** The watcher needs a corresponding session log on this Windows machine.

Run `./Panel-Placement.test.ps1` on Windows to check the placement calculations. The panel follows locally logged conversations from Codex desktop or CLI.
