# Counted task progress

**English** · **[繁體中文](#繁體中文)**

The custom CLI footer and the Windows panel can show task lists and counts that Codex reports through `progress.mjs`. In local Codex, use the reporter and native plan for checkpoints. Use an inline card when the user explicitly asks for a snapshot in the chat. For automatic reporting on multi-step local work, add the following to your Codex user `AGENTS.md` in `$env:CODEX_HOME` (default `~/.codex`). Replace the example path with the absolute path to this file.

```text
Progress: For multi-step local work, follow C:/path/to/codex-task-progres/REPORTING.md to report countable milestones and retain the native plan when available.
```

Start a new Codex conversation to pick up the guidance. Remove the line to stop prompting Codex for reports.

## Reporting from a Codex shell

Use `progress.mjs` from the directory that contains this file. The reporter discovers the active turn using `CODEX_THREAD_ID`. In these examples, replace the path with your actual installation folder.

```powershell
$reporter = 'C:\path\to\codex-task-progres\progress.mjs'
node $reporter report in_progress 'Check input files' 0/3 pending 'Build the result' pending 'Verify the result'
node $reporter report completed 'Check input files' in_progress 'Build the result' 1/4
```

Give each task a short title. Updates merge by title within the turn. Use the same title when reporting completed files or checks. An `in_progress` task needs `done/total`. If a completed task includes a count, report the full verified count. An indivisible task starts at `0/1` and becomes `completed` when verified. Group reports with regular shell work at meaningful milestones. Use `report --reset` before a replacement list if the task plan changes substantially within the turn.

If the project already uses Codex's `update_plan`, keep using it. Add a ` [done/total]` suffix to an active step when reporting a known count and relying on the native plan. If the reporter is unavailable, continue with normal Codex updates.

## 繁體中文

本機 Codex 透過回報程式和原生計畫更新進度。使用者明確要求在聊天中顯示快照時才使用內嵌卡片。若要啟用多步驟工作的細項回報，可把下面這行加到 Codex 使用者的 `AGENTS.md`。該檔案位於 `$env:CODEX_HOME` 指定的資料夾，預設為 `~/.codex`。請把範例路徑換成本檔案的絕對路徑。

```text
Progress: 本機多步驟工作請依照 C:/path/to/codex-task-progres/REPORTING.md 回報可計數的里程碑。有原生計畫時，也請保留原生計畫。
```

新開的 Codex 對話會讀到這行指引。想停用主動回報時，移除這行即可。

### 從 Codex shell 回報

使用本檔案旁的 `progress.mjs`。回報程式會用 `CODEX_THREAD_ID` 找到目前的工作輪次。請把下方的範例路徑換成你安裝的實際位置。

```powershell
$reporter = 'C:\path\to\codex-task-progres\progress.mjs'
node $reporter report in_progress '檢查輸入檔案' 0/3 pending '建立成果' pending '驗證成果'
node $reporter report completed '檢查輸入檔案' in_progress '建立成果' 1/4
```

同一輪的回報會依任務標題合併，更新時請沿用原本的標題。進行中任務 (`in_progress`) 須有「已完成數/總數」，例如已檢查的檔案數。若完成的任務附帶計數，請回報已驗證的完整數量。不能再細分的任務可從 `0/1` 開始，驗證後改成 `completed`。在有實際進展時回報，並盡量與原有的 shell 操作一起執行。如果同一輪內需要更換整份清單，可在 `report` 後加上 `--reset` 再傳新清單。

原本使用 Codex `update_plan` 的專案可以照常使用。如果只靠內建計畫回報，在進行中的任務標題末尾加 ` [已完成數/總數]` 即可帶入可計數進度。回報程式無法使用時，照常以 Codex 的方式更新進度即可。

## Token 使用模式 / Reporting modes

| Mode | Local Codex policy |
| --- | --- |
| Eco | 不加入額外進度指引，也不呼叫 reporter；Footer 被動讀取現有 native `update_plan`。沒有計畫時只顯示計時。 |
| Balanced (default when opting in) | 只更新原本的 native plan，在主要里程碑附上已驗證的 `[done/total]`；不重複呼叫 reporter。 |
| Detailed | 需子項計數時，使用本地 reporter，僅在可驗證計數或狀態改變時合併回報；與正常 shell 工作同批處理，避免額外呼叫。 |

若希望以 Balanced 運作，請以這行取代先前放入使用者 `AGENTS.md` 的進度回報指引：

> 多步驟工作優先沿用原生 update_plan，在主要里程碑有已驗證計數時附上 [done/total]；簡單問答不額外回報、不重複呼叫 reporter。

Eco 請移除先前的指引，不選用 Task Progress skill／回報工具；原生 Footer 可保持啟用。Detailed 才保留本文件前述 reporter 指引。上述為模型回報策略，不是強制宿主的設定；CLI 仍可選擇是否使用原生計畫。實際模型的呼叫及費用因宿主而異。
