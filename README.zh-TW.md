# Task Progress｜Codex 與 ChatGPT 即時任務進度

**讓 AI 工作看得見，不必再追問「做到哪裡了？」**

[English](README.md) · 繁體中文

研究、程式開發、資料整理或長篇文件，AI 一次可能工作好幾分鐘。Task Progress 將目前任務、已完成項目、進度與時間直接顯示在你工作的地方，不必反覆捲動聊天紀錄找資訊，也不用一直詢問進度。

![Codex CLI 任務進度：完成項目、計時及原有狀態資訊](docs/cli-footer.png)

*Codex CLI：進度與原本的模型、Context、額度資訊一起顯示。*

## 選擇適合你的版本

| 你使用的環境 | 可以得到什麼 | 安裝 |
| --- | --- | --- |
| **ChatGPT 網頁（Chrome／Edge）** | 輸入框正上方的常駐進度、全域自動配對、Windows 登入自啟管理 | **[網頁 v0.3.5 預覽版 — 安裝手冊](https://github.com/elvis-ntu/codex-task-progres/blob/windows/live-autostart-20261202/docs/web-persistent-progress.md)** · [下載原始碼 ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/windows/live-autostart-20261202.zip) |
| **Codex CLI** | 輸入框下方的任務進度、計時與原有狀態資訊 | **[CLI Plugin v0.4.0 — 安裝手冊](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.md#cli-自訂進度條)** · [下載原始碼 ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip) |
| **Codex Windows 桌面 App** | 可移動、置頂或跟隨 Codex 的獨立進度視窗 | **[Windows 浮動視窗 — 安裝手冊](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.md#windows-浮動進度視窗)** · [下載原始碼 ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip) |
| **iPhone／Safari** | 私人行動進度頁；支援的 ChatGPT 介面可選用即時卡片 | **[手機預覽版 — 安裝手冊](https://github.com/elvis-ntu/codex-task-progres/blob/codex/iphone-progress/docs/mobile-progress.md)** · [下載原始碼 ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/codex/iphone-progress.zip) |

**依你的使用環境選一個版本即可。** CLI 與 Windows 浮動視窗使用本機 Codex 工作紀錄。網頁與手機預覽版目前位於各自的開發分支，不在 main 下載檔內；也不是官方商店上架版本。

## 為什麼值得安裝？

- **知道 AI 正在做哪件事：** 里程碑清單、執行中與已完成狀態、可信計數及經過時間。
- **進度永遠在工作區旁：** 網頁面板位於輸入框上方，CLI 頁腳位於下方，Windows 浮動視窗可跟隨工作視窗。
- **不偽造百分比：** 綠色代表已回報完成；網頁版若尚無可信總量，使用金色活動條；整體明確標記已完成任務的比例。
- **新工作重新開始：** 網頁送出新訊息會重置進度，完成結果保留至下一輪；CLI 依本機工作回合更新。
- **減少回報負擔：** Eco、Balanced、Detailed 三種模式，計時、繪製及輪詢本身不呼叫 AI。
- **Windows 日常使用更省事：** 網頁預覽版提供登入自啟、系統匣管理、DPAPI 加密 Runtime API Key、服務重啟監控。瀏覽器保留全域設定。

## ChatGPT 網頁版｜快速開始

v0.3.5 適用 Chrome／Edge，輸入框上方保留一個進度面板，顯示對齊的任務條、活動指示、最後結果，各對話使用獨立通道。

**只想先看 AI 工作多久？** 使用 Eco，不需 Relay、Tunnel 或 ChatGPT MCP。

```powershell
git clone --branch windows/live-autostart-20261202 https://github.com/elvis-ntu/codex-task-progres.git task-progress-live
cd task-progress-live
npm run build:web-extension
```

在瀏覽器開啟 `edge://extensions` 或 `chrome://extensions`，在政策允許下開啟開發人員模式，載入產生的 `dist/web-extension` 資料夾。固定 Task Progress 圖示，開啟 ChatGPT、選 Eco 並儲存全域設定。

**想看到完整任務與即時進度？** 使用 Balanced。Windows 安裝器可在登入時管理本機 Relay 與 OpenAI Secure MCP Tunnel：

```powershell
.\Install-AutoStart.cmd
.\Check-Connection.ps1
```

首次要先取得具權限的 Tunnel ID、Runtime API Key 及官方 Tunnel Client，再於 ChatGPT 加入 Task Progress Live 並儲存瀏覽器全域設定。完整回報須有允許自訂 MCP 寫入的工作區；安裝器不會代替你申請憑證或建立 ChatGPT 外掛程式。新對話需先有 ID，首次回報指令仍須確認送出，擴充套件不會自動代送訊息。

**[查看網頁版完整安裝手冊 →](https://github.com/elvis-ntu/codex-task-progres/blob/windows/live-autostart-20261202/docs/web-persistent-progress.md)**

## Codex CLI｜快速開始

需要 Codex CLI 0.171.0 以上、Node.js 20.12 以上。在 PowerShell 的固定專案目錄安裝：

```powershell
git clone --branch main https://github.com/elvis-ntu/codex-task-progres.git
cd codex-task-progres
$progressRoot = (Get-Location).Path
codex plugin marketplace add $progressRoot
codex plugin add task-progress@codex-task-progress
codex mcp add task-progress -- node (Join-Path $progressRoot 'statusline.mjs')
codex features enable tui_extensions_statusline
```

重新啟動 Codex，輸入 `/statusline`，在 Provider 選單選擇 **Task Progress**。依[任務回報設定](REPORTING.md#繁體中文)設定使用者 AGENTS.md，讓新對話沿用回報方式。本機版不用架設雲端 Relay，也不用 Tunnel API Key。

**[CLI 完整安裝、macOS／Linux 指令、更新與排錯 →](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.md)**

## Windows 桌面浮動視窗

<img src="docs/windows-progress.png" width="440" alt="Windows 浮動視窗：任務進度、時間及預估剩餘時間">

在本機 Codex 桌面工作時，可以使用獨立、可移動的進度視窗。下載 main 版後雙擊 `Start-Codex-Progress.cmd`；想先試用，執行 `.\Start-Codex-Progress.cmd -Demo`。需要 Windows PowerShell 5.1 與 Node.js 20.12 以上。

**[安裝及使用 Windows 浮動視窗 →](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.md#windows-浮動進度視窗)**

## iPhone｜離開電腦也能看進度

<img src="https://github.com/elvis-ntu/codex-task-progres/blob/codex/iphone-progress/docs/mobile-progress.zh-TW.png?raw=true" width="340" alt="手機進度檢視器的繁體中文 WebKit 測試畫面">

手機預覽版提供 Safari 響應式頁面、私人唯讀連結；相容的 ChatGPT 介面可另開一張即時 MCP Apps 卡片。需要部署手機分支的 HTTPS Relay。這不是原生 iOS App 或輸入框擴充套件；實體 iPhone 與主機部署驗收仍待完成。

**[手機預覽版安裝及配對 →](https://github.com/elvis-ntu/codex-task-progres/blob/codex/iphone-progress/docs/mobile-progress.md)**

## 三種回報模式

| 模式 | 適合誰 | 行為 |
| --- | --- | --- |
| Eco 極省 | 只需要基本狀態與計時 | CLI 沿用原生計畫；網頁只觀測活動，不輪詢遠端資料 |
| **Balanced 平衡（推薦）** | 一般長時間、多步驟工作 | 初始清單、主要里程碑、結束回報 |
| Detailed 詳細 | 批次驗證或有可信細項計數的工作 | 更頻繁地回報已驗證數量或狀態 |

簡單問答不需額外回報。計時、繪製及輪詢不消耗 AI 模型呼叫，模型產生回報可能使用 Token。詳見[回報設定](REPORTING.md#繁體中文)與[回報資料量測試](docs/token-efficiency.md)；測試是 JSON 傳輸量，並非實際訂閱額度節省比例。

## 輸入框上方的進度元件

想用瀏覽器追蹤某個**本機 Codex 對話**而非 ChatGPT 網頁？執行 `node composer-preview.mjs YOUR_LOCAL_THREAD_ID`，開啟印出的本機網址，可切換回報模式。[本機預覽手冊](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.md#本機瀏覽器預覽)。

## 使用手冊與專案狀態

- **網頁：** [安裝、MCP／Tunnel、更新、解除安裝與故障排除](https://github.com/elvis-ntu/codex-task-progres/blob/windows/live-autostart-20261202/docs/web-persistent-progress.md)。
- **本機 Codex：** [安裝與常見問題](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.md) · [回報指引](REPORTING.md#繁體中文)。
- **手機：** [部署與配對](https://github.com/elvis-ntu/codex-task-progres/blob/codex/iphone-progress/docs/mobile-progress.md)。
- **開發者：** [網頁架構、版本變更與測試](https://github.com/elvis-ntu/codex-task-progres/blob/windows/live-autostart-20261202/docs/web-development.md) · [CLI 技術文件](docs/combined-statusline.md) · [手機驗證紀錄](https://github.com/elvis-ntu/codex-task-progres/blob/codex/iphone-progress/docs/mobile-verification.md)。
- **選用內嵌快照卡片：** [本機展示與連線設定](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.md#桌面與網頁的糖果卡片)。卡片會隨訊息捲動，並非常駐面板。

Task Progress 是非官方社群專案。v0.3.3 已在真實 ChatGPT 網頁帳號展示一輪完整即時回報；v0.3.5 已通過本機 Chromium 渲染檢查，最新版本的完整網頁實測、重開機、Watchdog 及手機真機驗收仍待完成。不提供原生 Windows 或 iPhone ChatGPT App 的輸入框整合。安裝前請確認工作區及瀏覽器政策。

靈感來自 [Claude Code Task Progress](https://github.com/elvis-ntu/claude-code-task-progress)。
