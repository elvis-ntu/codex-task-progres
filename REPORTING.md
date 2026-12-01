# Counted task progress / 任務進度回報

**[English](#english)** · **[繁體中文](#繁體中文)**

## English

The local CLI footer and optional Windows window read native plans and local reports. Timers and UI updates are model-free. Use inline snapshots only when explicitly requested.

| Mode | Local Codex policy |
| --- | --- |
| Eco | Native plans and timing without additional progress reports. |
| Balanced (recommended) | Reuse the existing plan and verified `[done/total]`; if unavailable, use local `set_tasks` deltas at major milestones. No duplicate reporter calls. |
| Detailed | Optional local reporter for meaningful, verified subtask count/status changes. |

Choose **Eco**, **Balanced**, or **Detailed** under **回報模式** in the [local preview](README.md#composer-progress-component). The selection is saved under `$env:CODEX_HOME` (default `~/.codex`). Add the following to your user `AGENTS.md` once, using the absolute path to your checkout:

```text
For local multi-step work, run node "C:/path/to/codex-task-progres/progress-mode.mjs" at the start and follow the mode in the adjacent REPORTING.md. Eco uses existing native plans only. Balanced and Detailed start with a milestone list and record final status. Balanced updates at major milestones. Detailed also reports verified subtask changes. Use update_plan if available, then local task-progress.set_tasks, then progress.mjs report as needed. Use one reporting method per checkpoint.
```

Start a new Codex conversation to load this guidance. Later choices apply to subsequent work. If the shell and preview use different Codex homes, add `--codex-home <absolute-path>` to the mode command and use the preview's Codex home. Loaded reporting tools or skills can still add definition tokens.

### Detailed mode: local shell reporter

Run the reporter from a durable checkout. It discovers the active turn from `CODEX_THREAD_ID`. Replace the example path with the actual installation location.

```powershell
$reporter = 'C:\path\to\codex-task-progres\progress.mjs'
node $reporter report in_progress 'Check input files' 0/3 pending 'Build the result' pending 'Verify the result'
node $reporter report completed 'Check input files' in_progress 'Build the result' 1/4
```

Updates merge by title within the same turn; keep titles stable. Active reporter tasks require `done/total`; when a completed task includes a count it must reflect the full verified total. A genuinely indivisible task may use 0/1 until verified. Group meaningful changes with normal shell work; do not duplicate the same progress in native plans and reporter calls. Use `report --reset` to replace a substantially changed plan. If the reporter is unavailable, continue with native Codex updates. With the native plan, append a verified ` [done/total]` to the active step when known, otherwise omit it.

For web pairing, mode switching, delta protocol and measurement, see [web setup](docs/web-persistent-progress.en.md) and [Token efficiency](docs/token-efficiency.en.md).

## 繁體中文

本機 CLI 頁腳及選配的 Windows 視窗讀取原生計畫與本機回報。計時及 UI 更新不呼叫模型。只有使用者明確要求時才使用內嵌快照。

| 模式 | 本機 Codex 回報策略 |
| --- | --- |
| Eco 極省模式 | 沿用原生計畫和計時，省去額外進度回報。 |
| Balanced 平衡模式（建議） | 優先沿用原生計畫與已驗證的 `[done/total]`；若無原生計畫工具，使用本機 `set_tasks` 增量回報，不重複呼叫 reporter。 |
| Detailed 詳細模式 | 需要有意義且已驗證的子項計數／狀態變更時，選用本機 reporter。 |

在[本機預覽](README.zh-TW.md#輸入框上方的進度元件)的「回報模式」點選 **Eco**、**Balanced** 或 **Detailed**。偏好儲存在 `$env:CODEX_HOME`（預設 `~/.codex`）。請在使用者的 `AGENTS.md` 加入以下指引，並換成專案的絕對路徑：

```text
本機多步驟工作開始時執行 node "C:/path/to/codex-task-progres/progress-mode.mjs"，依同目錄 REPORTING.md 使用目前模式。Eco 沿用原生計畫。Balanced 與 Detailed 先回報完整清單，結束前回報最後狀態。Balanced 在主要里程碑更新。Detailed 也更新已驗證的子項進度。優先使用 update_plan，再依序使用本機 task-progress.set_tasks 或 progress.mjs report。每個里程碑使用一種回報方式。
```

開一個新的 Codex 對話載入指引。之後在預覽切換模式，接下來的多步驟工作會讀取最新選擇。如果命令列與預覽使用不同的 Codex 資料夾，請在讀取指令加上 `--codex-home <絕對路徑>`，指定預覽使用的資料夾。已載入的工具或 Skill 仍可能有定義 Token 成本。

### Detailed 模式：從 Codex shell 回報

使用長期保留的專案目錄中的 reporter。它透過 `CODEX_THREAD_ID` 找到目前回合。請把範例路徑換成實際安裝位置。

```powershell
$reporter = 'C:\path\to\codex-task-progres\progress.mjs'
node $reporter report in_progress '檢查輸入檔案' 0/3 pending '建立成果' pending '驗證成果'
node $reporter report completed '檢查輸入檔案' in_progress '建立成果' 1/4
```

同一回合依任務標題合併更新，請沿用標題。Reporter 的進行中任務需提供已完成數／總數；完成任務若附計數，必須是已驗證的完整總數。不可再細分的任務可用 0/1，驗證後才完成。只有實際有意義的進度才回報，盡量與既有 shell 工作一起執行；不將相同進度重複回報至原生計畫和 reporter。若計畫大幅改變，使用 `report --reset` 替換清單。Reporter 無法使用時，照常使用 Codex 原生更新；原生計畫的進行中任務若有已驗證計數，在標題末尾加 ` [done/total]`，未知時省略。

網頁配對、模式切換、增量協定及量測方式見[網頁設定](docs/web-persistent-progress.md)與[省 Token 技術文件](docs/token-efficiency.md)。

## CLI fallback / CLI 備援（v0.3.1）

When `update_plan` is unavailable, the existing local statusline server advertises `set_tasks`. Start with reset=true and initial tasks; later send only changed rows. The tool returns a short acknowledgment and the footer reads successful tool completion records in the current thread's rollout. Unknown totals remain unknown; use 0/1 only for an indivisible milestone and 1/1 after it is actually verified. No extra AI calls for Eco. Existing successful card reports are a compatibility source, not the recommended CLI route. Restart the local MCP process after updating. Do not select duplicate or stale hosted progress skills.

如果這個工作階段沒有 `update_plan`，原本的本機 statusline MCP 服務會提供 `set_tasks`。第一次 reset=true 並附任務清單，後續只傳變動任務。服務只回覆簡短確認，Footer 從本輪成功工具紀錄讀取資料。未知總量不猜測，確實不可細分的里程碑才使用 0/1，實際驗證後才變成 1/1。Eco 不額外回報。既有成功卡片回報僅作相容來源，不是 CLI 建議路線。更新後重啟 MCP，不要重複選用舊的雲端進度 Skill。

[CLI recovery and zero-model tests / CLI 修復及零模型測試](docs/cli-fallback.md).

## Combined statusline / 整合式狀態列（v0.4.0）

The combined CLI footer restores available selected native information without changing reporting policy or adding model calls. Existing working v0.3.1 reporting instructions remain valid. See [upgrade and display limits](docs/combined-statusline.md).

整合式 CLI 頁腳重建已勾選且可取得的原生資訊，不改變回報策略、不新增模型呼叫。已正常運作的 v0.3.1 回報指引仍有效。參考[更新方式與版面限制](docs/combined-statusline.md)。
