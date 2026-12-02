# 在 Codex 安裝 Task Progress

[產品首頁](../README.zh-TW.md) · [English](in-conversation.en.md) · 繁體中文

如果你主要在終端機使用 Codex，選 CLI 頁腳；如果習慣桌面 App，可選 Windows 浮動視窗。兩者都讀取本機 Codex 工作資訊，不需要額外架設雲端 Relay。

## Codex CLI 與桌面 App

| 版本 | 安裝需求 | 進度顯示位置 |
| --- | --- | --- |
| CLI 頁腳（Plugin v0.4.0） | Codex CLI 0.171.0 以上、Node.js 20.12 以上、Git 或原始碼 ZIP | 終端機輸入框下方 |
| Windows 浮動視窗 | Windows PowerShell 5.1、Node.js 20.12 以上、本機 Codex 工作紀錄 | 可移動、可跟隨 Codex 的獨立視窗 |

[下載 main 原始碼 ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip)，解壓縮到固定目錄；或在一般終端機執行：

```powershell
git clone --branch main https://github.com/elvis-ntu/codex-task-progres.git
cd codex-task-progres
```

### CLI 自訂進度條

![Codex CLI 頁腳](cli-footer.png)

在專案目錄的**一般 PowerShell 終端機**執行，不是 Codex 對話輸入框：

```powershell
$progressRoot = (Get-Location).Path
codex plugin marketplace add $progressRoot
codex plugin add task-progress@codex-task-progress
codex mcp add task-progress -- node (Join-Path $progressRoot 'statusline.mjs')
codex features enable tui_extensions_statusline
```

重新啟動 Codex，輸入 `/statusline`，選 **Choose a status line provider**，再選 **Task Progress**。選擇會保留。

macOS／Linux 若使用相容 Codex CLI，可在 Shell 執行對應指令：

```bash
progress_root="$(pwd)"
codex plugin marketplace add "$progress_root"
codex plugin add task-progress@codex-task-progress
codex mcp add task-progress -- node "$progress_root/statusline.mjs"
codex features enable tui_extensions_statusline
```

依照[任務回報設定](../REPORTING.md#繁體中文)，將指引加到使用者的 `AGENTS.md`，讓未來的新本機對話依 Balanced 模式回報。若缺少原生 `update_plan`，已註冊的本機 MCP 會提供 `set_tasks`。CLI 不需要額外設定 ChatGPT 雲端外掛程式或 Tunnel Runtime API Key。

頁腳顯示計時、已回報任務及有資料的原生欄位，例如模型、Context、額度、Token 與 Git 分支。Codex 決定可用列數，部分任務明細可能被截斷。需要精簡畫面時，在 Codex 設定既有的 `[mcp_servers.task-progress.env]` 內設定 `CODEX_TASK_PROGRESS_LAYOUT = "compact"`；不要覆蓋整份設定。想恢復原生狀態列，在選單選 Default status line。

若使用自訂 `CODEX_HOME`，請讓 MCP、回報程式與本機預覽讀取相同目錄，詳見[整合式狀態列](combined-statusline.md)。

### Windows 浮動進度視窗

![Windows 浮動進度視窗](windows-progress.png)

在專案資料夾雙擊 `Start-Codex-Progress.cmd`，或在 PowerShell 執行：

```powershell
# 先試用示範畫面
.\Start-Codex-Progress.cmd -Demo

# 關閉示範視窗，再啟動實際進度監控
.\Start-Codex-Progress.cmd
```

開啟 Codex 執行多步驟的本機工作。浮動視窗預設追蹤最近工作的對話，也可從下拉選單指定對話。選「跟隨視窗」指定 Codex 視窗，拖曳面板到適合的位置；用「置頂」控制顯示。目標最小化或不在前景時，跟隨面板會隱藏。重啟後重新選擇目標即可沿用記錄的間距。

面板顯示計時、已回報進度及各任務狀態；有足夠已完成任務的計時資料時，可估算剩餘時間。這是獨立 Windows 視窗，不是原生 ChatGPT App 輸入框的擴充功能；沒有本機工作紀錄的雲端任務無法透過此方式追蹤。

## 本機瀏覽器預覽

<img src="composer-preview.png" width="360" alt="本機 Codex 工作預覽">

這個預覽追蹤指定的本機 Codex 對話，不是 Chrome／Edge 擴充套件。

```bash
node composer-preview.mjs YOUR_LOCAL_THREAD_ID
```

以本機 Codex 對話 UUID 取代範例 ID，再開啟終端機印出的本機網址。可在「回報模式」選擇 Eco、Balanced 或 Detailed；搭配[使用者 AGENTS.md 設定](../REPORTING.md#繁體中文)讓之後的工作讀取偏好。Context 與額度會在 Codex 回報新資料後更新。

## 更新與常見問題

已有安裝時，關閉 Codex，在**原本註冊的專案目錄**執行：

```bash
git pull --ff-only
npm run test:cli
```

重新啟動 Codex、沿用原本 Provider。若不知道原本註冊的目錄，參考[安全更新方式與版面限制](combined-statusline.md#upgrade--更新)。更新前確認沒有需要保留的本機修改。

| 現象 | 如何處理 |
| --- | --- |
| CLI 只有原生任務數 | 確認 MCP 註冊與功能開關，在 `/statusline` 選 Task Progress |
| 有計時，沒任務 | 設定回報指引，使用原生計畫或本機 `set_tasks` |
| 頁腳部分欄位被截斷 | 放大終端機或切換 compact 模式 |
| 浮動視窗一閃即關 | 檢查 Node.js 是否在 PATH，從終端機執行示範查看錯誤 |
| 追蹤錯誤對話 | 在面板選取正確對話，確認本機工作紀錄存在 |
| 沒有原生計畫工具 | [CLI 備援說明](cli-fallback.md) |

本機監控讀取 `CODEX_HOME/sessions`（預設 `~/.codex/sessions`），Shell 主動回報儲存在專案的 `.reports/`。請勿上傳含私人對話內容的紀錄。

## 網頁常駐面板與省 Token 模式

ChatGPT Chrome／Edge 請使用獨立的 [v0.3.5 網頁安裝手冊](https://github.com/elvis-ntu/codex-task-progres/blob/windows/live-autostart-20261202/docs/web-persistent-progress.md)。main 包含較舊的 v0.2.0 擴充套件，不含 Windows 自啟管理與全域配對。了解[回報模式及省量測試](token-efficiency.md)。

## 桌面與網頁的糖果卡片

糖果卡片是明確要求時才出現在對話中的快照，不是固定在輸入框旁的進度條。先試用本機展示：

```bash
npm ci
npm run card
```

開啟 `http://127.0.0.1:8787/demo`。服務亦提供快照 MCP 的 `/mcp`。在 Codex 本機註冊（PowerShell）：

```powershell
codex mcp add task-progress-card -- node (Join-Path (Get-Location).Path 'card-server.mjs') --stdio
```

若要供雲端 ChatGPT 使用，需要受保護的 HTTPS 端點或具權限的 Tunnel，以及帳號／工作區允許自訂 MCP。參考 [OpenAI 官方連線指引](https://help.openai.com/zh-hant/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)。快照服務提供 `show_task_progress`，不同於即時面板的 `report_task_progress`。已有 HTTPS MCP 且具外掛程式上傳權限時，可執行 `python package-plugin.py --mcp-url https://YOUR_HOST/mcp` 產生 `dist/task-progress-connected.zip`（僅包裝連線，不會部署服務）；只需要 Skill 時執行 `python package-plugin.py`。另可用 `npm run build:site` 建置快照服務，再自行設定 Sites 部署。

實際對話中能否繪製卡片由宿主決定；本機展示成功不等於原生 ChatGPT 驗收。想在 iPhone 追蹤即時工作，請參考[手機版手冊](https://github.com/elvis-ntu/codex-task-progres/blob/codex/iphone-progress/docs/mobile-progress.md)。

## 開發者參考

[整合式狀態列](combined-statusline.md) · [平台相容性研究](platform-research.md) · [任務回報規則](../REPORTING.md) · [省量技術文件](token-efficiency.md)。使用 `npm test` 測試分支，`npm run test:cli` 測試本機 Provider。這些本機測試不呼叫模型，也不代表每個宿主的實際顯示均已驗收。
