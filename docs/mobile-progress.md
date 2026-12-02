# 在 iPhone 查看 Task Progress

[產品首頁](../README.zh-TW.md) · [English](mobile-progress.en.md) · 繁體中文

離開電腦也可以查看 AI 工作到哪裡。Task Progress 提供適合手機的 Safari 進度頁，顯示任務狀態、進度條、計時，並可建立私人唯讀連結。

<img src="mobile-progress.zh-TW.png" width="380" alt="手機進度檢視器繁體中文 WebKit 測試畫面">

**版本：** `codex/iphone-progress` 分支的手機預覽版。圖片是 WebKit 手機尺寸測試畫面，不是實體 iPhone 截圖。Safari 與原生 ChatGPT 卡片仍須分別完成真機驗收。

## 有哪些使用方式？

| 方式 | 功能 |
| --- | --- |
| **Safari（建議先試用）** | 開啟私人即時進度頁，可將唯讀連結加入主畫面 |
| **ChatGPT 即時卡片** | 支援 MCP Apps 的宿主可開啟一張持續更新的卡片；位置及全螢幕由宿主決定 |
| **桌面瀏覽器** | 同一個 Relay 維持相容的回報及快照介面，可搭配既有的瀏覽器配對 |

不需要也沒有原生 iOS App 或輸入框擴充功能。目前不提供離線進度、保證背景輪詢或推播通知。

## 1. 部署手機版回報服務

準備 Git、Node.js 20.12 以上、能持續執行 Node 的電腦或主機，以及手機與 ChatGPT 都能存取的受保護 HTTPS 網址。要使用即時回報，ChatGPT 工作區須允許自訂 MCP 寫入工具。

[下載手機預覽版原始碼 ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/codex/iphone-progress.zip)，或指定分支下載：

```bash
git clone --branch codex/iphone-progress https://github.com/elvis-ntu/codex-task-progres.git task-progress-mobile
cd task-progress-mobile
npm ci
```

把範例的 `YOUR_HOST` 換成實際可連線的 HTTPS 網域，只填網址來源，不含 `/mcp` 或 `/mobile`。

**macOS／Linux**

```bash
export PUBLIC_ORIGIN=https://YOUR_HOST
export HOST=127.0.0.1
export PORT=8789
npm run live
```

**Windows PowerShell**

```powershell
$env:PUBLIC_ORIGIN = 'https://YOUR_HOST'
$env:HOST = '127.0.0.1'
$env:PORT = 8789
npm run live
```

上述指令會啟動本機程序，**不會自動購買主機、建立網域或通道**。須自行設定受保護的 HTTPS 入口／反向代理及請求限制，將 `/mcp`、`/mobile`、網頁資源、`/progress-view` 轉送至**同一個 Node 程序**；桌面擴充套件若也使用該服務，還要包含 `/progress-state`。主機若要求監聽所有介面，可設定 `HOST=0.0.0.0`，但須放在受保護的 HTTPS 入口後方。不要直接公開未保護的開發服務。

手機要持續接收進度，服務須持續執行；電腦睡眠或關機就無法提供。手機預覽分支未整合另一個 Windows 自啟管理分支，請使用主機的程序管理機制維持運作。資料暫存在單一程序記憶體，不是共用資料庫。

## 2. 在 ChatGPT 連接 Task Progress

請在 ChatGPT **網頁**依照 [OpenAI 官方自訂 MCP 連線指引](https://help.openai.com/zh-hant/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) 操作，帳號及工作區須有對應寫入權限。使用手機 Relay 的受保護 `https://YOUR_HOST/mcp` 端點建立或連接自訂外掛程式。安裝並取得核准後，確認工具有 `report_task_progress` 及 `open_task_progress`。

若原本就有即時 Relay，先更新部署、重啟服務並重新整理 ChatGPT 工具清單。若只看到 `show_task_progress`，表示連到另一個快照卡片服務。

## 3. 手機配對與試用

1. iPhone 的 Safari 開啟 `https://YOUR_HOST/mobile`；不要填 `localhost` 或 `127.0.0.1`，因為那是手機自己。
2. 點選「建立手機配對」，選 Balanced（主要里程碑）或 Detailed（更頻繁回報已驗證計數）。
3. 複製配對指令，貼到要追蹤的 ChatGPT 對話。執行多步驟工作時，選用已連接的 Task Progress Live。
4. 請 AI 完成三個可驗證的小任務，回到 Safari 觀察初始清單、中途回報與最後結果。

原本已有桌面通道時，可選「使用既有配對」，填寫原來的 64 字元私人寫入通道。它與唯讀連結不同，請勿分享寫入通道，也不要跨不相關對話共用。

若想使用即時卡片，請明確要求 ChatGPT 開啟這個配對的即時進度卡片。宿主支援時，同一張卡片會持續更新，不需每個里程碑重新插入。若宿主不支援，請改用 Safari。

## 4. 加入主畫面，每天快速查看

點「複製唯讀連結」，在 Safari 開啟，再從分享選單選「加入主畫面」。參考 [Apple 官方操作說明](https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/ios)。

這個捷徑只提供檢視，不會顯示寫入設定。原本分頁中的擁有者設定保存在該分頁工作階段；關閉分頁可能需要恢復配對。唯讀連結仍是私人連結，持有者能讀取對應進度，但不能寫入原通道。

## 如何閱讀進度？

已回報完成才顯示完成，未知總量不猜測百分比。手機版保留最後結果，收到下一輪初始回報時才切換。Safari 在頁面隱藏時暫停輪詢，回到前景會重新讀取；連線失敗則標示最後資料為非即時。

Relay 僅於記憶體保留必要資料，最後回報後最多 24 小時；重啟會清除。取消本機配對不會撤銷已分享的憑證，任務名稱也請避免敏感內容。

## 常見問題

| 現象 | 如何處理 |
| --- | --- |
| Safari 無法開啟 | 檢查公開 HTTPS 網址、代理路由及服務；不要用電腦 localhost |
| 網頁開得起來但沒有進度 | 確認同一 Relay、同一配對已有成功的初始回報 |
| 只有 `show_task_progress` | 改連即時 Relay 的 `/mcp` |
| 沒有卡片或卡片不更新 | 檢查宿主 MCP Apps 支援與連線，必要時用 Safari |
| `Session terminated` | 檢查部署、依 ChatGPT 支援流程重連並測試工具 |
| 重啟後畫面沒有舊資料 | 原資料在記憶體；開始新一輪回報 |

**開發者參考：** [協定、資料模型與隱私細節](mobile-development.md) · [測試及真機驗證](mobile-verification.md) · [桌面瀏覽器設定](https://github.com/elvis-ntu/codex-task-progres/blob/windows/live-autostart-20261202/docs/web-persistent-progress.md)。

