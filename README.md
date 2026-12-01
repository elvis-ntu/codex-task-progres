# Codex Task Progress

**English** · **[繁體中文](README.zh-TW.md)**

> An unofficial community project for Codex and ChatGPT.

## Progress inside the conversation

Task Progress shows verified milestones and counts while Codex or ChatGPT works. The CLI uses the original `solid` style, and the inline card uses the original glossy `candy` style. [Claude Code Task Progress](https://github.com/elvis-ntu/claude-code-task-progress)

| Surface | Where progress appears |
| --- | --- |
| Codex CLI | The custom footer stays under the prompt. It combines a live timer and measured task progress with the user's selected host statusline information (model, context, limits, tokens, Git branch, etc.) within the space available. The built-in `/statusline task-progress` shows completed milestones. |
| ChatGPT desktop app on Windows | Optional separate window that can follow a selected desktop window; not native composer integration. |
| [Local browser preview](#composer-progress-component) | A read-only view of a selected local conversation, with task progress, context usage, and recorded quotas. |
| ChatGPT web (Chrome/Edge) | Experimental extension mounts a panel next to the composer, without a separate progress window. Official web UI anchoring has not been accepted in a live account. |
| ChatGPT Chat or Work inline card | Optional Candy snapshot through HTTPS MCP; scrolls with the conversation. |
| iPhone Safari | Responsive live viewer from the same relay at `/mobile`, with private read-only links. No browser extension is required. Physical iPhone acceptance is still required. |
| ChatGPT on iPhone, when the host supports MCP Apps | Optional live card opened once with `open_task_progress`; the card reads later updates through the host bridge. It does not mount above the native composer. |

## Token-efficient reporting modes

The timer, drawing, and snapshot polling do not call the model. Extra AI usage comes from loaded reporting instructions/tools and model-generated reports, not elapsed wall-clock time. Plugin v0.4.0 and browser extension v0.2.0 support these reporting strategies:

| Mode | Local Codex | ChatGPT web extension |
| --- | --- | --- |
| Eco | Reuse the existing native plan and local timer; no additional reporter or reporting instructions. | Observed working timer only; no remote relay polling or task counts. |
| Balanced (recommended) | Add verified counts to the existing plan at major milestones; if unavailable, use local `set_tasks` deltas. No duplicate reporter calls. | Initial plan, major milestone deltas, and final report. |
| Detailed | Optional local reporter for meaningful verified subtask counts. | Delta reports when verified counts or task status meaningfully change. |

Balanced is the default when opting in to browser pairing. For local Codex, choose a mode in the local preview after adding the reporting setup to your user `AGENTS.md`. The footer can stay enabled in Eco. Loaded tools can still incur schema overhead. Simple questions require no additional reporting.

In the deterministic 10-task × 5-unit benchmark, full snapshots used 53 reports / 49,029 JSON argument bytes, Detailed deltas used 52 / 13,866 (71.7% less), and Balanced used 12 / 4,222 (91.4% less). Eco sent no reporting payloads. These are **payload measurements, not measured model-token savings or subscription usage**. Real A/B token measurement and full host integration remain unverified. [Modes, protocol, benchmark, and A/B instructions](docs/token-efficiency.en.md) · [CLI reporting setup](REPORTING.md#english).

## Install for your Codex user

For the custom footer, use Codex CLI 0.171.0 or newer and Node.js 20.12 or newer. Run from a checkout you intend to keep. These commands register the plugin and footer for your Codex user across repositories.

```powershell
$progressRoot = (Get-Location).Path
codex plugin marketplace add $progressRoot
codex plugin add task-progress@codex-task-progress
codex mcp add task-progress -- node (Join-Path $progressRoot 'statusline.mjs')
codex features enable tui_extensions_statusline
```

Restart Codex. In `/statusline`, select **Choose a status line provider**, then **Task Progress**. Codex saves the choice. To enable automatic milestone reporting in new local conversations, add the progress instruction to your user `AGENTS.md`. [Reporting setup](REPORTING.md#english) · [User-level setup details](docs/in-conversation.en.md#codex-cli-and-desktop)

### What the CLI footer shows

![Codex CLI footer showing two of two tasks complete at 100%, alongside context usage, five-hour and weekly quotas, and token counts.](docs/cli-footer.png)

*After the turn ends, the CLI footer still shows the time taken, `Tasks 2/2`, and the selected statusline fields.*

Since v0.4.0, the provider reads the host's configured `statusline_items` and rebuilds available selected fields in their original order. It preserves model/reasoning, thread, local Git branch, approval, Context, known 5-hour/weekly limits, token usage and reported cost. The task summary and metadata share the leading flowing text; per-task bars follow where the host has room. An idle conversation still shows metadata. Missing or unsupported fields are omitted rather than invented. See [combined statusline details and display limitations](docs/combined-statusline.md).

The timer starts when Codex is working, including before a task is reported. The leading text shows elapsed time, completed milestones, the overall percentage/bar when known, and the selected native information. When no native information is available, it also shows the current or most relevant task in the summary. Individual task details follow in the normal layout, with a bar only when the task percentage is known. Each task shows its status, reported units when available, and measured duration.

The final timer and task snapshot stay in the footer after the turn ends. A new turn in the same conversation starts fresh. `100%` requires every displayed milestone to be complete. An unknown active total leaves the overall percentage and bar blank.

Codex controls the space below the prompt. On 0.172.0, the footer supports multiple rows but can shrink to one row or be obscured by host views. The provider prioritizes the overall task summary and the selected metadata before optional per-task rows; narrow terminals or short host row budgets can still clip later information. To hide individual task rows while retaining metadata, set `CODEX_TASK_PROGRESS_LAYOUT=compact` in the existing `[mcp_servers.task-progress.env]` table and restart Codex. `node progress.mjs snapshot <thread-id>` returns the complete recorded list. [CLI behavior and verification](docs/platform-research.md#codex-cli)

Run `npm run test:cli` for all 16 CLI tests, including the combined-statusline and no-native-plan regressions. The existing v0.3.1 Windows configuration can be upgraded without re-registering the provider: [safe upgrade and acceptance checklist](docs/combined-statusline.md#upgrade--更新).

## Composer progress component

`mountComposerProgress(composer)` mounts one region immediately before the composer in a conversation layout owned by the caller. The chat history and composer need separate layout rows so scrolling the history leaves the region visible. Call `update(snapshot)` with the current view from `observe()` and `dispose()` when the conversation view closes. Include `composer-progress.css` in the host layout.

<img src="docs/composer-preview.en.png" width="380" alt="English-localized screenshot of the local preview showing Balanced mode, context usage, five-hour and weekly limits, and four of four tasks complete.">

*English-localized screenshot of the local preview. Balanced is selected, and the completed turn shows all four tasks, context usage, five-hour quota and reset time, and weekly quota.*

Run `node composer-preview.mjs <local-thread-id>` and open the printed loopback URL. The preview reads that conversation's local turn log and progress reports. Select **Eco**, **Balanced**, or **Detailed** under **回報模式** (Reporting mode) to save a preference for subsequent local work. Connect the preference to Codex using the [reporting setup](REPORTING.md#english). Usage and quotas update when Codex records new values. The task count appears when Codex reports a plan or milestone list.

With Playwright and Chromium available, run `node composer-progress.browser.mjs` to verify scrolling and turn transitions. The official Codex desktop app would need a host-provided composer entrypoint to mount this component. [Desktop integration status](docs/platform-research.md#輸入框正上方的常駐進度)

## iPhone and mobile progress

The live relay now includes a mobile viewer and an optional live MCP Apps card. Both read the same paired progress state. `report_task_progress` keeps its existing protocol and does not insert a new card at every milestone.

In Safari, open your deployed service's `/mobile`, select **Create mobile pairing**, and paste the generated reporting instruction into a conversation with Task Progress Live enabled. An existing channel can be restored with **Use an existing pairing**. Use **Copy read-only link** to open the same progress on another device without giving it the reporting key. In a compatible ChatGPT host, explicitly request one live card; later updates refresh that card through an app-only read tool.

<img src="docs/mobile-progress.en.png" width="390" alt="Mobile progress viewer showing verified task counts, a known overall percentage, elapsed time, and a private read-only link action.">

*WebKit mobile-viewport capture using test reports; this is not a physical iPhone or native ChatGPT acceptance screenshot.*

The page pauses polling while hidden and refreshes when you return. A failed read retains the last snapshot and labels the connection problem. Unknown work does not get an invented percentage, and ending or interrupting a turn does not mark unfinished tasks complete. The phone viewer uses the public HTTPS service; an iPhone's `localhost` cannot reach a server on your computer.

Run `npm ci` and `npm run live` on a long-running host, configure `PUBLIC_ORIGIN`, and expose `/mcp`, `/mobile`, and `/progress-view` through the same HTTPS service. Connect the custom MCP service on the web before using the connected plugin on your phone. See the **[complete mobile setup, upgrade, and iPhone acceptance guide](docs/mobile-progress.en.md)** for Bash/PowerShell commands and account/host requirements. Updating this repo does not update an already-running remote plugin.

## Experimental browser composer panel

A Chrome/Edge extension mounts one progress panel next to the ChatGPT web composer, rather than adding snapshots to the conversation. Build with `npm run build:web-extension`. Eco requires no relay; Balanced and Detailed use an explicitly paired relay (`npm run live` plus a secured HTTPS endpoint for ChatGPT). The extension has not been accepted in the official ChatGPT web UI and does not modify the official desktop app. [Setup, mode switching, privacy, and acceptance checklist](docs/web-persistent-progress.en.md).

## Preview the Candy card

The Candy card is an opt-in snapshot that scrolls with the conversation.

Run `npm ci` and `npm run card`, then open `http://127.0.0.1:8787/demo`. The hosted plugin backend reported an installation, while the ChatGPT web catalog returned “Plugin not found.” In-chat rendering on the web remains unverified. [Desktop and Web setup](docs/in-conversation.en.md#optional-inline-candy-cards) · [Platform research](docs/platform-research.md)

## Windows desktop progress window

Use a separate Windows window to see local Codex progress while you work. Keep the panel on top or attach it to a selected window. The official desktop composer entrypoint is tracked in [openai/codex #64925](https://github.com/openai/codex/issues/64925).

![Windows floating progress window in Traditional Chinese showing one of three tasks complete, 33% overall progress, an estimate, and the individual task states.](docs/windows-progress.png)

*The Windows floating panel during a local Codex turn. The interface is in Traditional Chinese.*

| In the screenshot | What it means |
| --- | --- |
| `1 / 3 項完成` · `33%` | One of three tasks is complete. |
| `預估剩餘 2m 30s` | Estimated time remaining, based on the duration of finished tasks. |
| `✓` · `◉` · `○` | Complete, in progress, and pending. The active task shows `0/1` and `15s` elapsed. |
| `處理中` · `1m 49s` | Elapsed time for the current Codex turn. The moving highlight indicates activity. |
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

Select **跟隨視窗** (Follow window), switch back to Codex, and drag the progress window by its title bar to place it above or beside the composer. The panel follows the target as it moves. It hides when the target is minimized or another app is active. After restarting the panel, select the target again to use your saved spacing.

### Use the floating panel

#### Try the demo

```powershell
.\Start-Codex-Progress.cmd -Demo
```

The [demo](docs/desktop-demo.png) opens with four sample tasks. Close that window and launch again without `-Demo` to follow real work.

#### Track real work

Open the panel and start work in the Codex desktop app. The panel follows the most recently active local turn. Use the drop-down to track a specific conversation, or pass `-ThreadId` followed by its UUID at launch.

| Source | What appears |
| --- | --- |
| Local turn events | The running timer, start/end of each turn, and interruptions. |
| Codex `update_plan`, when recorded in the local session | Task titles and statuses. An active step with a ` [done/total]` suffix also gets a counted progress bar. |
| The optional local reporter | Task titles, statuses, and explicit counts such as `3/5`. Once used in a turn, these entries drive the task list until the next turn. |

To enable counted progress across future conversations, follow the [reporting setup](REPORTING.md). The panel itself is a separate Windows window and can be placed wherever it fits your workflow.

#### How progress is calculated

Pending tasks are `0%` and completed tasks are `100%`. An active task uses its reported `done ÷ total`, capped at `99%` until Codex reports completion. If any active task has an unknown total, the panel shows statuses and elapsed time. The overall percentage appears once the totals are known.

The remaining-time estimate uses the average duration of finished tasks with known timings, multiplied by the number of unfinished tasks. It first appears after a timed task completes.

### Local data

The watcher reads local Codex session logs under `$env:CODEX_HOME\sessions`, defaulting to `~/.codex/sessions`. The panel displays turn state, the project folder name, and task metadata. Explicit reports are stored on disk in `.reports/` inside the panel folder. The panel and reporter run locally without making network requests.

### Troubleshooting

- **The launcher closes without a window.** Check that `node --version` works in PowerShell. Run `powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File .\Show-Progress.ps1 -Demo` from the project folder to see startup errors.
- **The timer runs, but there are no tasks.** The current turn has yet to report a list. Ask Codex to use `update_plan` or set up the [local reporter](REPORTING.md) for counted tasks.
- **A different conversation is showing.** Choose the conversation in the drop-down. The list shows the project folder and the first eight characters of the local thread ID.
- **A remote or cloud turn is missing.** The watcher needs a corresponding session log on this Windows machine.

Run `./Panel-Placement.test.ps1` on Windows to test panel placement. The CLI's persistent progress display is configured through `/statusline` in the terminal.

## Testing and upgrading

**Already using the v0.3.1 CLI footer?** Close Codex, update the checkout used by the registered MCP provider, run `npm run test:cli`, and restart. Keep the existing provider selection and `[tui] status_line` list. See the [Windows upgrade steps](docs/combined-statusline.md#upgrade--更新). No extra model call is needed for this check. The v0.4.0 package tests passed 26/26 in the isolated environment; Windows rendering and clipping still require acceptance.

For an existing clean checkout on `main`, run `git pull --ff-only`, then restart the configured CLI provider. Update or reinstall the plugin through the host's plugin manager if it still loads the old version. For the web extension, run `npm run build:web-extension`, reload it from the browser extensions page, and refresh ChatGPT; restart the relay from the updated checkout if used. Review the new reporting guidance and replace old instructions. Run `npm test` and `npm run benchmark:progress`; real Codex A/B instructions are in the [Token efficiency guide](docs/token-efficiency.en.md). Neither a source update nor a passing benchmark establishes official desktop or web UI acceptance.

### CLI works without `update_plan`

The local MCP provider now exposes `set_tasks` as a fallback when the host does not supply a native plan. It also recognizes compatible successful snapshot events in local rollout history. Update the user reporting guidance and restart Codex; do not launch a floating window or select a stale hosted card plugin. Run `npm run test:cli` without AI calls. [Recovery and acceptance](docs/cli-fallback.md).
