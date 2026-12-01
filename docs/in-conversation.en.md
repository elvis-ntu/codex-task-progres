# Using task progress in Codex and ChatGPT

**English** · **[繁體中文](in-conversation.md)**

The project follows the Claude implementation's milestones, verified counts, and completion semantics. The CLI uses solid bars, while optional inline cards use Candy styling. Timers and rendering do not call the model. Unknown totals remain unknown; never infer percentage from elapsed time.

## Codex CLI and desktop

Run from a durable checkout. These commands register the plugin for your Codex user across repositories. In desktop plugin settings, the local Codex Task Progress marketplace may also be used.

```powershell
codex plugin marketplace add (Get-Location).Path
codex plugin add task-progress@codex-task-progress
```

- **CLI:** the built-in `/statusline task-progress` shows completed milestones, e.g. Tasks 1/4. Use the custom provider below for timing and counted progress.
- **Windows desktop:** the optional separate window may follow a selected Codex window, using local logs and reports; it is not native composer integration. The host also offers its native task sidebar.

### Custom CLI footer

Requires Codex CLI 0.171.0 or later and Node.js 20.12 or later. From the checkout:

```powershell
codex mcp add task-progress -- node (Join-Path (Get-Location).Path 'statusline.mjs')
codex features enable tui_extensions_statusline
```

Restart Codex. In `/statusline`, choose **Choose a status line provider**, then **Task Progress**. The selection is saved. Alternatively, add the following to the existing `[tui]` table in `$env:CODEX_HOME/config.toml` (default `~/.codex/config.toml`):

```toml
[tui]
status_line_provider = { server = "task-progress", tool = "task_progress_statusline" }
```

If using a custom CODEX_HOME, insert `--env "CODEX_HOME=$env:CODEX_HOME"` before the registration command's separator. The footer reads native plan counts and local reports. Balanced is recommended: use the short user AGENTS.md instruction in [REPORTING.md](../REPORTING.md#english) to reuse the existing plan, or use local `set_tasks` when the native tool is unavailable, without redundant reporter calls. Eco removes extra guidance and Detailed opts into the reporter.

Illustrative v0.4.0 provider output (sample values, not a screenshot; actual visible rows depend on the host):

```text
Working 1m22s · Tasks 1/3 · 47% · ███████╱╱╱╱╱╱╱ · Model high · main · weekly 15% left
✓ Check input 1/1 12s · 100% · ██████████████
● Verify 2/5 18s · 40% · ██████╱╱╱╱╱╱╱╱
○ Review · 0% · ╱╱╱╱╱╱╱╱╱╱╱╱╱╱
```

Already running the previous provider? Follow the [upgrade steps](combined-statusline.md#upgrade--更新), not the fresh registration instructions above.

The timer starts even before a task plan arrives. Final snapshots stay visible until the next turn; missing end events may initially use the observed stop time and later reconcile with logs. Unknown active totals suppress the overall percentage and bar. The native footer is below the composer, not above it; the host controls available rows and can obscure it in interactive views. From v0.4.0, the provider rebuilds available selected host fields in their configured order, even when idle. The combined leading text contains the overall task progress and host metadata; individual task bars follow and can be clipped by the host's row budget. Set `CODEX_TASK_PROGRESS_LAYOUT = "compact"` in the existing `[mcp_servers.task-progress.env]` table to hide individual task bars while retaining host metadata. See [combined statusline](combined-statusline.md). Reselect the provider if reads time out.

## Persistent web panel and Token efficiency

The Chrome/Edge extension v0.2.0 is a separate experimental web solution. Eco shows an observed timer without an MCP relay; Balanced and Detailed use a paired relay and delta reports. See [web setup](web-persistent-progress.en.md) for installation and mode changes, and [Token efficiency](token-efficiency.en.md) for reproducible payload benchmarks and real-model A/B instructions. Real official ChatGPT web UI acceptance is pending. This extension cannot be mounted into the official desktop app; the native CLI footer remains below the prompt.

## Optional inline Candy cards

An inline card is a snapshot that scrolls with the conversation. Use it only when explicitly requested. To preview, run:

```powershell
npm ci
npm run card
```

Open `http://127.0.0.1:8787/demo`. The server listens locally by default and exposes Streamable HTTP at `/mcp`. For cloud ChatGPT, use an HTTPS endpoint reachable by ChatGPT or a secure tunnel. The card tool consumes only the supplied snapshot, not local logs. See the [official connection guide](https://developers.openai.com/plugins/deploy/connect-chatgpt).

To register the local snapshot tool in Codex after npm ci:

```powershell
codex mcp add task-progress-card -- node (Join-Path (Get-Location).Path 'card-server.mjs') --stdio
```

Start a new conversation; inline card rendering depends on host support. Package an existing HTTPS MCP endpoint via `python package-plugin.py --mcp-url <HTTPS>/mcp` to create `dist/task-progress-connected.zip`. Where available, use the admin plugin upload interface to install it. This packages a connection, not a hosted service. For a snapshot-card deployment to Sites, `npm run build:site` builds `dist/server/index.js`; configure your own Sites project and its MCP capability. For skills only, `python package-plugin.py` creates `dist/task-progress.zip`.

## Try it and verify

Use a real multi-step request in Balanced or Detailed. Reuse native plan milestones and known verified counts. Report only meaningful changes and finish truthfully. Simple questions and Eco need no additional progress calls. For the persistent web extension, use the instruction generated after pairing rather than repeatedly requesting snapshots.

Run `npm test` and `npm run benchmark:progress` from the checkout. See the [web acceptance checklist](web-persistent-progress.en.md) and [real Token A/B guide](token-efficiency.en.md). Host integration and actual model usage are separate from the deterministic payload benchmark.

## CLI fallback / CLI 備援

If `update_plan` is unavailable, use the local MCP `task-progress.set_tasks` tool at verified milestones. Follow the updated [user instruction](../REPORTING.md#english). Do not use `show_task_progress` for the CLI footer.

[CLI recovery and acceptance / 修復及驗收](cli-fallback.md).
