# Codex 任務進度

**[English](README.md)** · **繁體中文**

> 適用於 Codex 與 ChatGPT 的非官方社群專案。

## 在對話中顯示進度

Task Progress 在 Codex 或 ChatGPT 工作期間顯示已驗證的里程碑與計數。CLI 採用 Claude 版的 `solid` 樣式，內嵌卡片採用原版的高光 `candy` 樣式。 [Claude Code 任務進度](https://github.com/elvis-ntu/claude-code-task-progress)

| 介面 | 顯示位置 |
| --- | --- |
| Codex CLI | 自訂頁腳固定在輸入框下方，整合即時計時、實測任務進度及原本選取的模型、Context、額度、Token、Git 分支等資訊，依宿主可用空間顯示。原生 `/statusline task-progress` 顯示已完成階段數。 |
| ChatGPT 桌面 App（Windows） | 選配獨立視窗，可跟隨指定桌面視窗；並非輸入框原生整合。 |
| [本機瀏覽器預覽](#輸入框上方的進度元件) | 唯讀追蹤指定的本機對話，顯示任務進度、上下文用量與已回報的額度。 |
| ChatGPT 網頁（Chrome/Edge） | 實驗性擴充套件把面板掛在輸入框旁，不開啟獨立進度視窗；官方網頁實際帳戶尚未完成定位驗收。 |
| ChatGPT Chat 或 Work 內嵌卡片 | 選用的 HTTPS MCP 糖果快照，仍會隨對話捲動。 |
| iPhone Safari | 同一回報服務的 `/mobile` 提供手機即時檢視器與私人唯讀連結，不需瀏覽器擴充套件；仍需 iPhone 真機驗收。 |
| 支援 MCP Apps 的 iPhone ChatGPT 宿主 | 以 `open_task_progress` 開啟一次即時卡片，後續經宿主橋接讀取更新；不會掛到原生輸入框上方。 |

## Token 省量模式

計時、繪圖及快照輪詢皆不呼叫模型。額外的 AI 用量來自載入回報指引／工具，以及模型主動回報的內容，而非經過時間。Plugin v0.4.0 與瀏覽器擴充套件 v0.2.0 提供以下回報策略：

| 模式 | 本機 Codex | ChatGPT 網頁擴充套件 |
| --- | --- | --- |
| Eco 極省模式 | 沿用原生計畫與本機計時，不加額外回報指引、不呼叫 reporter。 | 僅觀測工作計時，不輪詢遠端服務，不顯示任務計數。 |
| Balanced 平衡模式（建議） | 沿用原生計畫附上已驗證計數；若無原生工具，使用本機 `set_tasks` 增量回報，不重複呼叫 reporter。 | 初始清單、主要里程碑增量回報及結束回報。 |
| Detailed 詳細模式 | 需要時選用本機 reporter，回報有意義的已驗證子項計數。 | 已驗證計數或任務狀態有意義地改變時增量回報。 |

Balanced 為網頁配對的預設模式。本機 Codex 只需在使用者 `AGENTS.md` 設定一次回報指引，之後即可在本機預覽切換。Eco 仍可保留頁腳。已載入的工具可能有定義成本。簡單問答不額外回報。

在固定的 10 項任務 × 5 個工作單位基準測試中，舊版完整清單為 53 次／49,029 JSON 參數 bytes；Detailed 增量為 52 次／13,866 bytes（減少 71.7%）；Balanced 為 12 次／4,222 bytes（減少 91.4%）；Eco 無額外回報資料。以上是**回報資料量，不是實測 AI Token 節省率或訂閱額度**。真實模型 A/B 與完整宿主整合尚未驗證。[模式、協定、基準與 A/B 說明](docs/token-efficiency.md) · [CLI 回報設定](REPORTING.md#繁體中文)。

## 全域安裝到 Codex 使用者帳戶

自訂頁腳需要 Codex CLI 0.171.0 和 Node.js 20.12 或更新版本。在會長期保留的 repo 根目錄執行。這些指令將外掛與自訂頁腳註冊到 Codex 使用者層級，各個專案都能使用。

```powershell
$progressRoot = (Get-Location).Path
codex plugin marketplace add $progressRoot
codex plugin add task-progress@codex-task-progress
codex mcp add task-progress -- node (Join-Path $progressRoot 'statusline.mjs')
codex features enable tui_extensions_statusline
```

重開 Codex，在 `/statusline` 選擇 **Choose a status line provider**，再選 **Task Progress**。Codex 會記住這個選擇。若要讓新的本機對話自動回報里程碑，請將進度指引加入使用者的 `AGENTS.md`。 [回報設定](REPORTING.md#繁體中文) · [全域安裝細節](docs/in-conversation.md#codex-cli-與桌面-app)

### CLI 頁腳的顯示方式

![Codex CLI 頁腳顯示兩項任務全數完成、整體進度 100%、上下文用量、5 小時及每週額度，以及 Token 用量。](docs/cli-footer.png)

*回合結束後，CLI 頁腳仍保留總用時（`Turn ended 22s`）、已完成任務數（`Tasks 2/2`）及原先選取的狀態資訊。*

v0.4.0 起，Provider 讀取宿主的 `statusline_items`，依照原本選取順序重建可取得的資訊：模型／推理等級、對話、本機 Git 分支、批准模式、Context、已知 5 小時／每週額度、Token 用量及宿主回報的費用。總進度與原本資訊共用優先顯示區；個別任務條排在後面，有足夠列數才顯示。待命時仍顯示原本資訊，不會整列消失。不支援或缺少的資料省略，不偽造數值。[整合式狀態列與版面限制](docs/combined-statusline.md)。

Codex 開始工作就會計時，即使尚未建立任務。優先顯示總用時、已完成的里程碑數、可計算的整體百分比與進度條，以及已勾選的原生資訊。若沒有可取得的原生資訊，摘要也會顯示目前或最相關的任務。一般版面在其後安排個別任務明細，僅在百分比已知時繪製個別進度條。各任務顯示狀態、已回報的完成數／總數與量到的用時。

本輪結束後，頁腳保留最後的任務與停止的計時。同一對話開始新一輪時，頁腳會重置。`100%` 只在所有里程碑都已完成時顯示。若有進行中的任務尚無總數，頁腳會省略整體百分比和進度條。

Codex 0.172.0 的頁腳支援多列，實際可用列數由宿主分配。版面較小時可能只剩一列，宿主的互動畫面也可能遮住頁腳。總進度與原本資訊會優先呈現，終端較窄或宿主提供的列數不足時，後方資訊仍可能被截斷。若要隱藏個別任務條而保留原本資訊，可在既有的 `[mcp_servers.task-progress.env]` 設定表加入 `CODEX_TASK_PROGRESS_LAYOUT = "compact"`，再重開 Codex。完整清單可用 `node progress.mjs snapshot <thread-id>` 查看。 [CLI 行為與驗證](docs/platform-research.md#codex-cli)

執行 `npm run test:cli` 可跑完 16 項 CLI 測試（包含整合式狀態列及無原生計畫的備援測試）。已正常運作的 v0.3.1 Windows 設定不必重新註冊 Provider：[安全更新與驗收清單](docs/combined-statusline.md#upgrade--更新)。

## 輸入框上方的進度元件

`mountComposerProgress(composer)` 會在呼叫端管理的對話頁面中，把一個進度區放到輸入框正上方。對話歷史與輸入區應分開排版，讓歷史可單獨捲動。載入 `composer-progress.css` 後，用 `update(snapshot)` 傳入 `observe()` 的目前回合快照，離開對話時呼叫 `dispose()`。

<img src="docs/composer-preview.zh-TW.png" width="380" alt="本機對話進度預覽選用 Balanced，顯示上下文用量、5 小時與每週剩餘額度，以及四項任務全數完成。">

*本機預覽的繁體中文原圖。畫面已選用 Balanced，可查看四項已完成任務、上下文用量、5 小時剩餘額度與重置時間，以及每週剩餘額度。*

執行 `node composer-preview.mjs <本機對話 UUID>`，再開啟命令印出的本機網址。預覽會讀取指定對話的本機回合紀錄和進度回報。點選「回報模式」下的 **Eco**、**Balanced** 或 **Detailed**，可儲存後續本機工作的偏好。依照[回報設定](REPORTING.md#繁體中文)讓 Codex 讀取偏好。用量和額度會隨 Codex 新增的紀錄更新。Codex 回報計畫或里程碑清單後，面板就會顯示任務總數。

已有 Playwright 和 Chromium 的環境可執行 `node composer-progress.browser.mjs`，驗證捲動和回合切換。官方 Codex 桌面 App 仍需提供輸入區掛載點才能使用此元件。 [桌面整合狀態](docs/platform-research.md#輸入框正上方的常駐進度)

## iPhone 與手機進度

即時回報服務現在包含手機檢視器，以及選用的 MCP Apps 即時卡片。兩者讀取同一個已配對的進度。`report_task_progress` 沿用原本協定，回報里程碑時不會反覆插入新卡片。

用 Safari 開啟已部署服務的 `/mobile`，點選 **建立手機配對**，再將產生的回報指令貼到已啟用 Task Progress Live 的對話。已有通道時，可用 **接續已配對的對話** 恢復。**複製唯讀連結** 可讓另一個裝置查看同一份進度，無須提供寫入配對碼。在支援的 ChatGPT 宿主中，明確要求開啟一張即時卡片，後續便由介面專用的讀取工具更新同一張卡。

<img src="docs/mobile-progress.zh-TW.png" width="390" alt="手機進度頁顯示已驗證的任務計數、可計算的整體百分比、經過時間，以及複製唯讀連結功能。">

*以測試回報產生的 WebKit 手機視窗截圖；不是實體 iPhone 或原生 ChatGPT 的驗收截圖。*

離開頁面時暫停輪詢，回到前景後重新同步。讀取失敗時保留上次快照並標示連線問題。未知工作量不會產生虛構百分比，結束或中斷回合也不會把未完成任務改為完成。手機使用的是公開 HTTPS 服務；iPhone 的 `localhost` 無法連到電腦上的伺服器。

在可持續執行的主機上使用 `npm ci`、`npm run live`，設定 `PUBLIC_ORIGIN`，並透過同一個 HTTPS 服務提供 `/mcp`、`/mobile` 與 `/progress-view`。先在網頁端連接自訂 MCP，再於手機使用已連接的外掛。完整的 Bash／PowerShell 指令、升級方式與帳戶／宿主限制，請看 **[手機安裝與 iPhone 驗收指南](docs/mobile-progress.md)**。更新 repo 檔案不會自動更新另一台主機正在執行的外掛。

## 網頁版常駐進度面板（實驗性）

Chrome/Edge 擴充套件將單一進度面板掛在 ChatGPT 網頁輸入框旁，而非反覆插入卡片。執行 `npm run build:web-extension` 建置擴充套件。Eco 不需要回報服務；Balanced 與 Detailed 使用明確配對的回報服務（`npm run live`，另需安全的 HTTPS 端點供 ChatGPT 連線）。官方 ChatGPT 網頁尚未完成實機驗收，且不會修改官方桌面 App。[安裝、模式切換、隱私及驗收清單](docs/web-persistent-progress.md)。

## 預覽糖果卡片

糖果卡片是隨對話捲動的快照，僅在使用者明確要求時回報。

執行 `npm ci` 和 `npm run card`，再開啟 `http://127.0.0.1:8787/demo`。雲端外掛後端回報已安裝，ChatGPT 網頁目錄回報「找不到外掛程式」。網頁對話內的卡片尚未驗證。 [桌面與網頁連線](docs/in-conversation.md#桌面與網頁的糖果卡片) · [跨平台查證](docs/platform-research.md)

## Windows 桌面進度視窗

桌面版可用獨立的 Windows 視窗持續顯示本機 Codex 的進度。面板可以置頂，或跟隨選定的視窗一起移動。官方桌面 App 的原生掛載需求另由 [openai/codex #64925](https://github.com/openai/codex/issues/64925) 追蹤。

![Windows 浮動進度視窗顯示三項任務已完成一項、整體進度 33%、預估剩餘時間與各任務狀態。](docs/windows-progress.png)

*本機 Codex 工作期間的 Windows 浮動面板。*

| 畫面標示 | 代表什麼 |
| --- | --- |
| `1 / 3 項完成` · `33%` | 三項任務已完成一項。 |
| `預估剩餘 2m 30s` | 根據已完成任務的用時估算的剩餘時間。 |
| `✓` · `◉` · `○` | 已完成、進行中、等待中。畫面中正在做的任務顯示 `0/1`，已用 `15s`。 |
| `處理中` · `1m 49s` | Codex 本輪工作的經過時間。滑動亮條表示本輪仍在處理。 |
| `置頂` | 切換面板是否顯示在其他視窗上方。 |

### 功能

- 每個任務各有進度條，面板會顯示完成數、整體百分比、各任務用時和預估剩餘時間。
- Codex 一開始工作就會計時，即使這輪尚未回報任務清單。
- 自動追蹤最近有活動的本機對話。多個對話並行時，可以用下拉選單固定追蹤其中一個。
- 每輪工作使用自己的任務清單。本輪結束後，面板仍保留最後的結果供查看。

### 安裝浮動面板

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

若要讓面板跟隨 Codex，點 **跟隨視窗** 後切回 Codex，再拖曳進度視窗的標題列，把它放到輸入框上方或旁邊。面板會跟著選定的視窗移動，切換到其他程式或最小化時會隱藏。重新開啟面板後可再選一次目標視窗，載入上次保存的間距。

### 使用浮動面板

#### 先試示範畫面

```powershell
.\Start-Codex-Progress.cmd -Demo
```

[示範模式](docs/desktop-demo.png)會開啟四項範例任務。關掉示範視窗，移除 `-Demo` 再啟動，就能追蹤實際工作。

#### 顯示實際進度

開啟面板後，在 Codex 桌面版開始工作。面板預設會跟隨近期有活動的本機對話。可以用下拉選單鎖定特定對話，或啟動時用 `-ThreadId` 加上對話的 UUID。

| 資料來源 | 面板顯示什麼 |
| --- | --- |
| 本機回合事件 | 本輪工作的開始、結束、中斷以及處理中計時。 |
| Codex 的 `update_plan`，以本機工作階段有記錄為準 | 任務標題和狀態。進行中任務的標題帶有 ` [已完成數/總數]` 時，也會顯示數量進度。 |
| 選用的本機回報工具 | 任務標題、狀態和 `3/5` 這類可計數進度。啟用後，本輪會優先顯示這份清單。 |

若想讓後續對話自動回報細項進度，請依照 [回報設定](REPORTING.md#繁體中文) 加入 Codex 個人指引。面板是獨立的 Windows 視窗，可移到方便查看的位置。

#### 進度怎麼算

等待中的任務是 `0%`，已完成的任務是 `100%`。進行中的任務用「已完成數 ÷ 總數」計算，Codex 標記完成前最高顯示 `99%`。有進行中任務的總數仍未知時，面板會顯示狀態和用時，等總數確認後再顯示整體百分比。

預估剩餘時間等於已量到用時的完成任務平均用時乘以未完成任務數。至少有一項已完成任務的用時可用時，面板才會顯示估算。

### 本機資料

面板讀取 `$env:CODEX_HOME\sessions` 下的本機 Codex 記錄，預設位置為 `~/.codex/sessions`。顯示資料包括回合狀態、專案資料夾名稱和任務資訊。主動回報的資料儲存在面板資料夾內的 `.reports/`。面板和回報工具都在本機執行，運作時不會連線到網路。

### 問題排查

- **啟動後沒有視窗。** 先確認 PowerShell 裡能執行 `node --version`。要查看啟動錯誤，可在專案資料夾執行 `powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File .\Show-Progress.ps1 -Demo`。
- **計時有走，卻沒有任務。** 這輪尚未回報清單。可以請 Codex 使用 `update_plan`，或設定[本機回報工具](REPORTING.md#繁體中文)取得可計數的進度。
- **顯示的是另一個對話。** 用下拉選單選擇要追蹤的對話。選單會顯示專案資料夾名稱和本機對話 ID 的前八個字元。
- **找不到遠端或雲端工作的進度。** 這台 Windows 電腦上需要有對應的工作階段記錄。

在 Windows 執行 `./Panel-Placement.test.ps1` 可驗證面板定位的計算。CLI 的常駐頁腳以 `/statusline` 設定，會在同一個終端內使用。

## 測試與更新

**已使用 v0.3.1 CLI 頁腳？** 關閉 Codex，更新已註冊的 MCP Provider 所使用的專案，執行 `npm run test:cli` 再重啟。保留原本的 Provider 選擇與 `[tui] status_line` 清單。參考 [Windows 更新步驟](docs/combined-statusline.md#upgrade--更新)。這項檢查不必呼叫模型。v0.4.0 於隔離環境的套件測試 26/26 通過，Windows 實際繪製與截斷行為仍待驗收。

已有乾淨的 main 工作目錄時，執行 `git pull --ff-only`，再重啟已設定的 CLI 提供者。若宿主仍載入舊版外掛，請透過外掛管理介面更新或重新安裝。網頁擴充套件執行 `npm run build:web-extension`，在瀏覽器的擴充套件管理頁重新載入後，重新整理 ChatGPT；若使用回報服務，也從更新後的工作目錄重啟服務。請替換舊的回報指引。執行 `npm test` 與 `npm run benchmark:progress`，實際 Codex A/B 方式見[省 Token 文件](docs/token-efficiency.md)。更新原始碼或通過基準測試，均不代表已通過官方桌面或網頁實機驗收。

### CLI 沒有 `update_plan` 時的備援

本機 MCP Provider 新增 `set_tasks`，供沒有原生計畫工具的工作階段使用，並可辨識本機紀錄中相容的成功卡片事件。更新使用者回報指引並重啟 Codex，不需要另開浮動視窗，也不要選用舊雲端卡片外掛。執行 `npm run test:cli` 不需呼叫 AI。[修復及驗收](docs/cli-fallback.md)。
