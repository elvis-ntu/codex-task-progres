# Combined Statusline / 整合式狀態列

**v0.4.0 · English / 繁體中文**

## Why / 原因

In Codex CLI 0.172.0, choosing an MCP statusline provider replaces the built-in statusline. v0.3.1 displayed progress but discarded the original host metadata. The new provider consumes the complete documented host snapshot and rebuilds supported selected fields in the user's order. No second provider, external window, conversation card or extra model call is needed for rendering.

Codex CLI 0.172.0 選用 MCP Provider 時會取代原生狀態列。v0.3.1 雖然成功顯示進度，卻未重建原有狀態資訊。新版讀取完整的宿主快照，依原本勾選順序重建支援的欄位，不必另開視窗、重複選擇 Provider、插入卡片或額外呼叫模型。

## Layout / 版面

- Idle: selected host information remains visible when no task has started.
- Working and ended: overall progress/timer and selected metadata share the leading flowing line; individual task bars follow, up to eight rows (prioritizing the active task in long plans). The host controls wrapping and truncation. An unknown total never produces a guessed bar or percentage.
- `CODEX_TASK_PROGRESS_LAYOUT=compact` hides individual rows, not the metadata. Full task data is still available via `node progress.mjs snapshot <thread-id>`.
- 待命：尚無任務時仍顯示原本資訊。
- 執行中／結束：總進度及計時與原本資訊共用優先顯示區。個別任務條排在後面，最多輸出八列明細（較長計畫優先保留目前的任務）；由宿主折行及截斷。未知總量不偽造百分比。
- Compact 模式只隱藏個別任務條，仍保留原本資訊。完整清單可透過 `node progress.mjs snapshot <thread-id>` 查看。

**Important / 重要限制:** The ordinary Codex footer has a two-row total budget, including hints; the separate workspace composer has at most four. Even though the provider emits all available selected fields and task rows, not all can fit in a narrow terminal or a short status area. The leading summary and host metadata have priority. The footer remains below the input, not above it. The current host interface does not supply the terminal width or row budget, or the user's native color-toggle value. Semantic theme colors are used. This is a reconstruction of available fields, not pixel-identical native rendering.

一般 Codex 頁腳總預算為兩列，含快捷提示；獨立工作區輸入框最多四列。即使 Provider 輸出所有可取得的已選欄位及明細，窄終端或高度不足時仍可能截斷，無法保證每列都可見。總進度與原本資訊優先。頁腳仍在輸入框下方；宿主未提供終端寬度、列數預算或原生顏色開關欄位。使用語意主題色，並非像素完全相同的原生狀態列。

## Data sources / 資料來源

| Information | Source and handling |
| --- | --- |
| Model, reasoning, thread, approval, permissions | Documented thread snapshot |
| Context and usage | Host-reported context percentage/window and cumulative input/output; blended used tokens = input minus cache-read input plus output, as in 0.172.0 |
| Five-hour and weekly limits | Exact 300/10080-minute Codex windows; omit unknown or different durations |
| Cost and credits | Only when reported by host; no price estimate from guessed rates |
| Git branch and project name | Local workspace Git commands, no shell or network; 250ms timeout, 5s cache |
| Other fields | Version, provider, profile, service tier, raw output and workspace headline when available |

模型、推理等級、對話名稱、批准／權限與 Context 從宿主快照取得；累計 Token 不重複加計快取，used tokens 沿用 0.172.0 的公式（input 減 cache-read input 加 output）。5 小時／每週額度僅採用對應 300／10080 分鐘的 Codex 視窗，未知或其他週期不亂套標籤。費用／credits 只顯示宿主回報值。本機 Git 分支／專案根目錄名稱透過無 shell、無網路的 Git 查詢，250ms 逾時及 5 秒快取。也支援版本、provider、profile、service tier、raw output 及 workspace headline（有資料時）。

Native pull-request number, branch change statistics, hostname and Daybreak toggle are not reconstructed in this version. They are omitted if selected; the documented snapshot does not include their full native values. Detached HEAD or unavailable local Git data is also omitted. Unknown fields are skipped, zero is not missing, and a checked native task-progress field does not create a duplicate panel.

本版不重建原生 PR 編號、分支變更統計、hostname 與 Daybreak 開關：宿主快照不提供完整原始值，勾選時仍會省略。Detached HEAD 或無法取得本機 Git 的情況也省略。缺值不等於零；勾選原生 task-progress 不會重複產生面板。

## Upgrade / 更新

Close Codex, update the existing registered checkout, run `npm run test:cli`, and restart normally. The same provider ID, tool, resource URI and MCP registration are preserved. No changes to config.toml, AGENTS.md, or reinstallation are needed for an already-working v0.3.1 configuration. The original `[tui] status_line` items remain the source of the order. The provider picker remains **Task Progress**. To change the displayed list, edit existing statusline selections (or the existing `status_line` array); do not replace the whole config. If returning to the native-only UI, select **Default status line**.

關閉 Codex、更新原本註冊的 repo，執行 `npm run test:cli`，以一般權限重啟 Codex。沿用原本的 Provider ID、工具、資源 URI 與 MCP 註冊，已可運作的 v0.3.1 不必修改 config.toml、AGENTS.md 或重新安裝。讀取原有 `[tui] status_line` 清單及順序，Provider 仍為 **Task Progress**。想調整選項時改既有的狀態列選項或原 `status_line` 陣列，不要覆蓋整份設定。若要退回只顯示原生資訊，選 **Default status line**。

### Existing Windows installation / 既有 Windows 安裝

Run the following in a **normal PowerShell terminal, not the Codex chat input**, after closing Codex. It locates the registered `statusline.mjs` checkout. If that path is not a Git checkout, the branch is not main, or there are local changes, stop and inspect instead of overwriting files.

先關閉 Codex，以下指令貼到**一般權限的 PowerShell 終端機，不是 Codex 對話輸入框**。先找到 MCP 註冊的 `statusline.mjs` 所在專案。若不是 Git 工作目錄、目前不是 main 或有本機修改，先停止檢查，不要覆蓋檔案。

```powershell
# Locate the existing MCP registration / 找到既有註冊
$raw = codex mcp get task-progress --json
if ($LASTEXITCODE -ne 0) { throw 'Cannot read MCP registration' }
$config = $raw | ConvertFrom-Json
$entry = $config.transport.args[0]
if (-not $entry -or -not (Test-Path -LiteralPath $entry -PathType Leaf) -or (Split-Path -Leaf $entry) -ne 'statusline.mjs') { throw 'Check the registered statusline.mjs path' }
Set-Location -LiteralPath (Split-Path -Parent $entry)

# Avoid overwriting local work / 保護本機修改
$branch = git branch --show-current
if ($LASTEXITCODE -ne 0 -or $branch -ne 'main') { throw 'Expected the existing main checkout' }
$changes = git status --porcelain
if ($LASTEXITCODE -ne 0 -or $changes) { throw 'Check local changes before updating' }

# Update and test without AI / 更新及零模型測試
git pull --ff-only origin main
if ($LASTEXITCODE -ne 0) { throw 'Update failed' }
npm run test:cli
if ($LASTEXITCODE -ne 0) { throw 'CLI tests failed; do not claim acceptance' }
```

For the v0.4.0 release, expect 16 passing CLI tests and zero failures. Then launch Codex normally. If the old provider was already selected, no additional registration or TOML edit is required. If there is a remaining startup warning, inspect F2 rather than repeatedly asking the model to test a bar.

v0.4.0 預期 CLI 測試 16 項通過、0 項失敗，再正常啟動 Codex。若原本已選擇 Task Progress，不必另行註冊或修改 TOML。若仍有啟動警告，按 F2 檢查，不必反覆消耗模型額度測試進度條。

### Acceptance checklist / 實機驗收清單

| Check / 驗收項目 | Expected / 預期 | v0.4.0 evidence / 目前證據 |
| --- | --- | --- |
| Idle / 待命 | Selected model, context and other available fields / 顯示已勾選且有資料的欄位 | Provider test; Windows pending / 程式通過、實機待驗 |
| Working / 執行中 | Timer, known overall progress and selected metadata coexist / 計時、已知總進度、原始資訊共存 | Provider test; Windows pending / 程式通過、實機待驗 |
| Completion / 結束 | Last task state retained; metadata continues to update / 保留最後任務狀態，原始資訊繼續更新 | Provider test; Windows pending / 程式通過、實機待驗 |
| Narrow or limited rows / 窄視窗或列數不足 | No independent window; host may clip later fields and details / 不另開視窗；宿主可能截斷後方欄位與明細 | Host source inspected; visual acceptance pending / 原始碼查證、視覺待驗 |
| Unknown data / 缺值 | Do not invent percentages, limits or costs / 不猜測百分比、額度與費用 | Provider test / 程式通過 |

Use the next ordinary multi-step work turn for visual acceptance. The test suite above does not require model calls. Do not treat a passing tool-call transcript as proof that the actual combined footer was visible.

下一次正常的多步驟工作再觀察畫面。上述測試不需呼叫模型；對話內的工具呼叫紀錄通過，不代表整合式頁腳已實際顯示。

## Evidence and acceptance / 測試與驗收

Four added stdio regression cases cover idle metadata and order, task progress and metadata coexistence, final retention/new-turn reset, missing/zero usage, and compact ordering. The complete package Node test command (26 tests, including 16 CLI tests) passed in the isolated Linux Node 22.16.0 environment using the committed source files and synthetic host snapshots; the local Git branch test creates a real temporary repository. The old provider failed the original three cases. No model calls or user account quota were used. This verifies provider output, not actual Windows terminal rendering. Official Codex 0.172.0 host layout and wrapping were inspected from source. Real Windows acceptance is still required; do not claim every field or detail row fits.

新增四項 stdio 回歸案例：待命及原有順序、進度與原本資訊共存、結束保留／新輪重置、缺值與零、精簡版優先順序。完整 Node 套件測試 26 項（含 CLI 16 項）在隔離 Linux Node 22.16.0 通過，使用合成宿主快照，Git 分支測試建立真實的暫存 repo。舊版原先三項測試失敗。測試未呼叫模型、不消耗使用者帳戶額度。這是 Provider 輸出驗證，並非 Windows 實際終端繪製驗收。官方 0.172.0 版面及折行限制從原始碼查證，仍需實機驗收，不宣稱所有欄位與明細都能塞進頁腳。

Reference / 參考：[Codex statusline schema](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/skills/src/assets/samples/create-statusline/references/statusline.d.ts) · [Host row allocation](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/tui/src/bottom_pane/chat_composer/composer_layout.rs) · [Host clipping tests](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/tui/src/bottom_pane/chat_composer/status_surface_tests.rs).
