# Codex 任務進度

**[English](README.md)** · **繁體中文**

> 適用於 Windows 上的 Codex，為社群製作的非官方專案。

延續我們的 [Claude Code 任務進度](https://github.com/elvis-ntu/claude-code-task-progress) 專案，在 Codex 工作時用浮動面板顯示每個任務的進度、用時，以及預估剩餘時間。面板可以置頂，拖到輸入框旁邊就能一邊工作一邊看進度。

![Windows 上的 Codex 任務進度示範。四項任務已完成一項，整體進度為 40%，進行中的任務已完成 3/5。](docs/desktop-demo.png)

*Windows 浮動面板的示範畫面。*

| 畫面標示 | 代表什麼 |
| --- | --- |
| `1 / 4 項完成` · `40%` | 四項任務已完成一項。整體百分比也計入進行中任務已回報的進度。 |
| `預估剩餘 5m 30s` | 根據已完成任務的用時估算的剩餘時間。 |
| `✓` · `◉` · `○` | 已完成、進行中、等待中。畫面中正在做的任務已完成 `3/5`，用時 `1m 25s`。 |
| `處理中` · `3m 30s` | Codex 本輪工作的經過時間。滑動亮條表示本輪仍在處理。 |
| `置頂` | 切換面板是否顯示在其他視窗上方。 |

## 功能

- 每個任務各有進度條，面板會顯示完成數、整體百分比、各任務用時和預估剩餘時間。
- Codex 一開始工作就會計時，即使這輪尚未回報任務清單。
- 自動追蹤最近有活動的本機對話。多個對話並行時，可以用下拉選單固定追蹤其中一個。
- 每輪工作使用自己的任務清單。本輪結束後，面板仍保留最後的結果供查看。

## 安裝

需要 Windows、Windows PowerShell 5.1，以及已加入 `PATH` 的 Node.js 20.12 或更新版本。

下載並解壓縮 [原始碼 ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip)，或用 Git 下載：

```powershell
git clone https://github.com/elvis-ntu/codex-task-progres.git
cd codex-task-progres
```

在資料夾內雙擊 `Start-Codex-Progress.cmd`，也可以在該資料夾開啟 PowerShell 後執行：

```powershell
.\Start-Codex-Progress.cmd
```

## 使用

### 1. 先試示範畫面

```powershell
.\Start-Codex-Progress.cmd -Demo
```

這會開啟截圖中的四項範例任務。關掉示範視窗，移除 `-Demo` 再啟動，就能追蹤實際工作。

### 2. 顯示實際進度

開啟面板後，在 Codex 桌面版或本機 CLI 開始一項多步驟工作。面板預設會跟隨近期有活動的對話。也可以用下拉選單指定對話，或在啟動時用 `-ThreadId` 加上對話的 UUID。

| 資料來源 | 面板顯示什麼 |
| --- | --- |
| 本機回合事件 | 本輪工作的開始、結束、中斷以及處理中計時。 |
| Codex 的 `update_plan`，以本機工作階段有記錄為準 | 任務標題和狀態。進行中任務的標題帶有 ` [已完成數/總數]` 時，也會顯示數量進度。 |
| 選用的本機回報工具 | 任務標題、狀態和 `3/5` 這類可計數進度。啟用後，本輪會優先顯示這份清單。 |

若想讓後續對話自動回報細項進度，請依照 [回報設定](REPORTING.md#繁體中文) 加入 Codex 個人指引。面板是獨立的 Windows 視窗，可移到方便查看的位置。

### 進度怎麼算

等待中的任務是 `0%`，已完成的任務是 `100%`。進行中的任務用「已完成數 ÷ 總數」計算，Codex 標記完成前最高顯示 `99%`。沒有已知總數的進行中任務顯示 `—`，整體百分比只平均有數值的任務。Codex 回報時，數值就會更新。兩次回報之間，底部計時仍會繼續。

預估剩餘時間等於已量到用時的完成任務平均用時乘以未完成任務數。至少有一項已完成任務的用時可用時，面板才會顯示估算。

## 本機資料

面板讀取 `$env:CODEX_HOME\sessions` 下的本機 Codex 記錄，預設位置為 `~/.codex/sessions`。顯示資料包括回合狀態、專案資料夾名稱和任務資訊。主動回報的資料儲存在面板資料夾內的 `.reports/`。面板和回報工具都在本機執行，運作時不會連線到網路。

## 問題排查

- **啟動後沒有視窗。** 先確認 PowerShell 裡能執行 `node --version`。要查看啟動錯誤，可在專案資料夾執行 `powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File .\Show-Progress.ps1 -Demo`。
- **計時有走，卻沒有任務。** 這輪尚未回報清單。可以請 Codex 使用 `update_plan`，或設定[本機回報工具](REPORTING.md#繁體中文)取得可計數的進度。
- **顯示的是另一個對話。** 用下拉選單選擇要追蹤的對話。選單會顯示專案資料夾名稱和本機對話 ID 的前八個字元。
- **找不到遠端或雲端工作的進度。** 這台 Windows 電腦上需要有對應的工作階段記錄。

面板與啟動程式已在 Windows 11 驗證。使用本機 Codex CLI 時，面板也從本機工作階段記錄讀取進度。
