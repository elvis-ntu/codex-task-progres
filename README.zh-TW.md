# Task Progress｜AI 即時任務進度

> **Web Chat 新版（Native Session 預覽 v0.4.6）**：2026-12-02 已在實際 Edge 新視窗、新對話成功自動配對，不需貼上設定或金鑰。新版包含透明圓角 PNG、Windows 系統匣圖示及中英文 Q&A。若要使用這個模式，請前往[新版專案首頁](https://github.com/elvis-ntu/codex-task-progres/blob/experimental/native-session-pairing/README.zh-TW.md)、[安裝手冊](https://github.com/elvis-ntu/codex-task-progres/blob/experimental/native-session-pairing/docs/web-persistent-progress.md)或[Web Chat Q&A](https://github.com/elvis-ntu/codex-task-progres/blob/experimental/native-session-pairing/docs/web-chat-faq.zh-TW.md)。本 main 分支保留 v0.3.7 舊版 Web Chat 實作；Native Session 仍需多輪及並行對話驗收。

**不必再問 AI「做到哪裡了？」讓進度一直在你眼前。**

[English](README.md) · [安裝與更新](#安裝與更新) · [各平台功能](#各平台安裝設定與功能) · [Token 用量](#token-用量預估) · [隱私安全](#隱私安全與免責聲明)

無論你在終端機開發程式、使用 Codex 桌面 App，還是在 ChatGPT 網頁執行長時間研究，Task Progress 都能讓目前工作、完成項目、進度條與經過時間清楚可見。不必反覆捲動對話找資訊，也不用一直追問 AI。

<p align="center"><a href="docs/product/platforms.webp"><img src="docs/product/platforms.webp" alt="Task Progress 支援 CLI、Desktop 與 Web Chat 三個平台" width="760"></a></p>

<table>
<tr>
<th width="33%">Codex CLI</th>
<th width="33%">Codex Desktop（Windows）</th>
<th width="33%">ChatGPT Web Chat</th>
</tr>
<tr>
<td align="center" valign="top"><a href="docs/cli-footer.png"><img src="docs/cli-footer.png" alt="Codex CLI 頁腳：任務進度與使用量" width="300"></a></td>
<td align="center" valign="top"><a href="docs/windows-progress.png"><img src="docs/windows-progress.png" alt="Windows 桌面 Codex 浮動進度面板" width="300"></a></td>
<td align="center" valign="top"><a href="docs/product/web-progress.zh-TW.png"><img src="docs/product/web-progress.zh-TW.png" alt="ChatGPT 網頁實機截圖：四項任務完成，7 分 14 秒，100%" width="300"></a></td>
</tr>
<tr>
<td align="center">終端機整合式進度列</td>
<td align="center">可跟隨工作視窗的獨立面板</td>
<td align="center">輸入框上方的常駐進度條</td>
</tr>
</table>

*點擊圖片可放大。Web Chat 使用 v0.3.5 真實工作截圖；Desktop 為目前提供的 Windows 浮動面板，並非原生側欄。*

**一個專案，三種工作環境。** 網頁預覽版原始碼同時包含 CLI Plugin、Windows 桌面面板及瀏覽器擴充套件。你可以在同一台電腦安裝並同時使用三種介面，各自追蹤對應的工作來源；並非跨平台自動同步同一個對話的進度。

## 安裝與更新

### 下載

| 版本 | 包含功能 | 下載 |
| --- | --- | --- |
| **統一原始碼（所有平台）** | CLI v0.4.0、Windows 浮動面板及登入自啟管理、Chrome／Edge v0.3.7 | [下載原始碼 ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip) · [main 分支](https://github.com/elvis-ntu/codex-task-progres/tree/main) |

準備 [Node.js](https://nodejs.org/) 20.12 以上；若使用 Git，再安裝 [Git](https://git-scm.com/)。將專案保留在固定目錄，新電腦若要使用三平台預覽版：

```powershell
git clone --branch main https://github.com/elvis-ntu/codex-task-progres.git task-progress
cd task-progress
```

也可以下載對應 ZIP，解壓縮後在該資料夾開啟終端機。接著依下方各平台說明，設定你想使用的功能。不需要另外申請付費的 Task Progress 帳號。

### 已安裝，如何更新？

在原本安裝且沒有未處理本機修改的專案目錄執行：

```powershell
# 安全更新，避免覆蓋本機修改
git pull --ff-only

# 有使用 ChatGPT 網頁版時，重新建置擴充套件
npm run build:web-extension
```

重新啟動 Codex 與 Windows 浮動面板。在 Chrome／Edge 的擴充套件管理頁，重新載入**原本那個**擴充套件，再重新整理 ChatGPT。本次更新包含無主控台啟動器，請再執行一次 `.\Install-AutoStart.cmd` 更新 Windows 登入排程；既有憑證會沿用。後續若只有 Relay 更新，可由系統匣重啟服務。沿用原本專案目錄及擴充套件，可保留既有註冊與一般配對設定。若相依套件有變動，先執行 `npm ci`；更新前確認本機修改已妥善保留。

ZIP 版本可重新下載 main 的原始碼，更新原本的安裝資料夾，並保留本機設定與回報紀錄。不必為了更新先移除已安裝的擴充套件。

[本機 Codex 完整手冊](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.md) · [ChatGPT 網頁完整手冊](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/web-persistent-progress.md)

## 各平台安裝設定與功能

### 1. Codex CLI｜在終端機直接看進度

<a href="docs/cli-footer.png"><img src="docs/cli-footer.png" alt="Codex CLI 整合式任務進度列" width="820"></a>

顯示本輪經過時間、已完成里程碑、可信任務計數，同時保留可取得的原有狀態資訊，例如模型、Context、額度、Token、Git 分支。不需要架設雲端 Relay，也不需 Tunnel Runtime API Key。

需要 Codex CLI 0.171.0 以上及 Node.js 20.12 以上。在固定的專案目錄開啟 PowerShell：

```powershell
$progressRoot = (Get-Location).Path
codex plugin marketplace add $progressRoot
codex plugin add task-progress@codex-task-progress
codex mcp add task-progress -- node (Join-Path $progressRoot 'statusline.mjs')
codex features enable tui_extensions_statusline
```

重新啟動 Codex，輸入 `/statusline`，選擇 **Choose a status line provider**，再選 **Task Progress**。依照[任務回報設定](REPORTING.md#繁體中文)設定使用者的 `AGENTS.md`，讓新對話沿用原生計畫或回報已驗證的里程碑。頁腳可用高度由 Codex 決定，窄終端可切換 compact 模式。

[macOS／Linux 指令、完整設定與故障排除](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.md#cli-自訂進度條)

### 2. Codex Desktop｜讓進度跟著工作視窗

<img src="docs/windows-progress.png" alt="Windows 桌面浮動面板：任務進度及預估剩餘時間" width="480">

使用可移動、置頂或跟隨 Codex 的 Windows 浮動視窗。讀取本機 Codex 工作紀錄，顯示任務狀態、計時及已回報的進度；有足夠已完成任務的時間資料時，也可估算剩餘時間。

需要 Windows PowerShell 5.1 與 Node.js 20.12 以上。在專案目錄雙擊 `Start-Codex-Progress.cmd`，或使用下列指令：

```powershell
# 先試用示範畫面
.\Start-Codex-Progress.cmd -Demo

# 關閉示範後，開始追蹤實際工作
.\Start-Codex-Progress.cmd
```

可選擇指定的本機對話，或跟隨最近工作中的對話。「跟隨視窗」可將面板放在 Codex 旁邊。「置頂」可保持面板可見。目前是獨立伴隨視窗，沒有取代官方桌面原生側欄；若雲端工作沒有對應本機 Codex 紀錄，這個面板無法追蹤。

[完整 Windows 桌面版安裝手冊](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.md#windows-浮動進度視窗)

### 3. ChatGPT Web Chat｜輸入框上方的即時進度

<a href="docs/product/web-progress.zh-TW.png"><img src="docs/product/web-progress.zh-TW.png" alt="v0.3.5 真實 ChatGPT 網頁任務進度：4/4、100%、7m14s" width="920"></a>

*真實 v0.3.5 ChatGPT 工作完成截圖。*

在 ChatGPT 網頁上，不用捲動對話也能知道 AI 做到哪裡。各列進度條固定對齊，未知精確計數時以金色活動條表示處理中，工作完成後保留最後結果，下一次送出新訊息再重置。擴充套件可保留全域配對設定，並為新對話準備回報指令，但不會替你送出訊息。

**步驟 A — 安裝擴充套件。** 在三平台預覽版專案目錄執行：

```powershell
npm run build:web-extension
```

在 `edge://extensions` 或 `chrome://extensions` 啟用開發人員模式（須符合瀏覽器管理政策），選擇「載入未封裝的擴充功能」，載入產生的 `dist/web-extension` 資料夾。將 Task Progress 固定在工具列並重新整理 ChatGPT。

**步驟 B — 選擇只計時或完整回報。** Eco 模式直接選取並儲存全域設定，不需 Relay、Tunnel 或 MCP。Balanced／Detailed 模式則需要即時回報服務、安全的 ChatGPT 連線及自訂 MCP 寫入權限。

Windows 使用者首次需先取得自己的 Tunnel ID、具權限的 Runtime API Key 及官方 Tunnel Client，再在專案目錄執行：

```powershell
.\Install-AutoStart.cmd
.\Check-Connection.ps1
```

安裝器會補齊缺少的相依套件，設定 Windows 登入自啟並管理 Relay 與 Tunnel。檢查 Relay、TunnelHealth、TunnelReady、AutoStart 狀態；本機健康不代表 MCP 工作階段一定有效。詳細步驟見[首次 Tunnel 與 API 設定手冊](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/web-persistent-progress.md)及 [OpenAI 官方自訂 MCP 指引](https://help.openai.com/zh-hant/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)。

**靜默啟動與連線狀態**

<table>
<tr><th>背景啟動</th><th>專屬系統匣圖示</th></tr>
<tr>
<td align="center" valign="middle"><a href="docs/product/silent-startup.webp"><img src="docs/product/silent-startup.webp" alt="Windows 桌面示意：僅顯示 Task Progress 系統匣圖示" width="295"></a></td>
<td align="center" valign="middle"><a href="docs/product/tray-states.zh-TW.webp"><img src="docs/product/tray-states.zh-TW.webp" alt="綠點：正常連線，Relay 與 Tunnel 就緒；琥珀點：等待連線，啟動中或連線異常" width="444"></a></td>
</tr>
</table>

登入排程採用 GUI 啟動器，設計目標是不跳出主控台視窗。專屬系統匣圖示以綠點表示 Relay 與 Tunnel 就緒，琥珀點表示啟動中、等待或連線異常。按右鍵可使用連線診斷與服務管理。上圖為設計示意，並非 Windows 實機重開機的驗收截圖；狀態點不代表 AI 任務完成比例，也不代表 ChatGPT MCP 工作階段已成功連線。

**步驟 C — 連接 ChatGPT 與配對。** 在有權限的 ChatGPT 工作區新增或選取 Task Progress Live，確認提供 `report_task_progress`。開啟瀏覽器工具列擴充套件，啟用全域自動配對、選擇 Balanced、輸入本機服務根網址 `http://127.0.0.1:8789`，按「儲存全域設定」。新對話可自動準備回報設定，與正常問題一起送出，並確保 MCP 工具可用。

<table>
<tr><th>全域自動連線與進度診斷</th><th>目前對話與個別設定</th></tr>
<tr><td align="center" valign="top"><a href="docs/product/web-settings.zh-TW.png"><img src="docs/product/web-settings.zh-TW.png" alt="實際全域設定：Relay HTTP 200、掛載及可見性正常" width="360"></a></td>
<td align="center" valign="top"><a href="docs/product/web-conversation.zh-TW.png"><img src="docs/product/web-conversation.zh-TW.png" alt="實際對話配對設定，私人配對資訊已遮蔽" width="360"></a></td></tr>
</table>

*使用者提供的 v0.3.5 實際操作畫面；已遮蔽私人配對資訊。*

Windows 登入自啟管理可在登入後維持服務運作，並提供異常重啟機制；瀏覽器會保存全域設定。一般新對話可在取得對話 ID 前預先準備回報，宿主必要的工具選取仍由使用者確認，不必每次開機重新建立配對。重開機與 Watchdog 完整驗收仍須另外確認。

**[完整網頁版安裝、MCP／API 設定、自動啟動、更新及故障排除 →](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/web-persistent-progress.md)**

### 新對話免手動貼上與自動停止（v0.3.7）

啟用全域自動配對，勾選「自動準備首次回報設定」及「直接輸入需求，自動附加設定」，儲存一次。之後一般新對話可先於本機準備獨立通道，等到有實際純文字需求時，依輸入、貼上或輸入法完成事件自動附加可見回報設定；不需另送設定訊息。既有授權不會被擅自變更，擴充套件不會代送、攔截送出或替你選取宿主工具。若 MCP 不可用或準備不及，仍以本機計時備援。暫時對話與不支援路徑不適用。

**結束保護：** 宿主停止控制項持續消失達 2.5 秒後，若 Relay 仍回報執行中，面板會鎖定最後確認的快照並顯示已中斷，停止計時及動畫；不會將未完成任務改成完成。遲到的正式結束回報仍可被接受。此判斷依宿主 DOM，真實 Edge／Chrome 第一輪與停止行為仍需實機驗收。

**限制：** 本版免除手動複製貼上，不代表回報設定文字已從對話消失，亦無法保證 ChatGPT 在每個新對話自動載入 MCP。

## Token 用量預估

你可以依工作需求選擇回報頻率。計時、畫面繪製、本機紀錄讀取及快照輪詢本身不呼叫 AI 模型。

| 模式 | 適合的工作 | 額外回報方式 |
| --- | --- | --- |
| Eco 極省 | 只需基本狀態與計時 | 本機 CLI 沿用原生計畫；網頁只觀測活動 |
| **Balanced 平衡（推薦）** | 程式開發、研究、多步驟工作 | 初始清單、主要里程碑、結束回報 |
| Detailed 詳細 | 可取得可信細項計數的批次工作 | 更頻繁回報已驗證的數量及狀態 |

**額外用量參考：** 本專案以 10 項任務、每項 5 個已驗證子項進行固定情境測試，量測精簡 JSON 回報參數的資料量。下列 Token 僅用每 3～4 個 UTF-8 bytes 約 1 Token 做粗略換算，並非實際模型 tokenizer 結果。

| 回報策略 | 回報次數 | JSON 參數 bytes | 粗估參數 Token（不含其他成本） | 資料量減少 |
| --- | ---: | ---: | ---: | ---: |
| 完整快照（比較基準） | 53 | 49,029 | 12,257～16,343 | — |
| Detailed 增量回報 | 52 | 13,866 | 3,467～4,622 | 71.7% |
| **Balanced 增量回報** | **12** | **4,222** | **1,056～1,408** | **91.4%** |
| Eco | 0 | 0 | 0 | 無額外回報 |

實際 Token 取決於模型、語言、工具定義、工具回傳、重複上下文與快取；不含一般 AI 工作用量。這是網頁回報資料量測試，不能直接套用到本機 CLI 原生計畫。Eco 的 0 代表沒有額外回報參數，不代表 AI 免費使用。簡單問答不必額外回報。[完整量測方式及真實 Token A/B 測試](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/token-efficiency.md)。

## 隱私安全與免責聲明

**你的金鑰由你自己保管。** 不需要把 ChatGPT 帳號密碼、OpenAI API Key 或 Tunnel Runtime API Key 提供給本專案的作者，也不需要另外建立作者端的服務帳號。

- **本機 Codex：** CLI 與浮動面板使用本機工作紀錄、任務回報。
- **ChatGPT 網頁：** 擴充套件觀察輸入框與可見控制項，不讀取對話歷史或 Cookie；已回報的任務名稱及計數透過你自己的配對 Relay 傳送。請避免敏感任務名稱。Relay 於記憶體暫存進度，最後回報後最多 24 小時，程序重啟即清除。
- **Tunnel API Key：** Windows 安裝器由你在本機輸入自己的 Runtime API Key，使用 Windows DPAPI 加密保存，啟動時交給官方 Tunnel 子程序；不需要將金鑰交給作者。
- **配對安全：** 各對話配對碼是私人通道憑證，不是帳號 API Key；請勿分享，文件截圖已遮蔽。不要上傳敏感工作紀錄，也不要直接公開未受保護的 Relay。

**免責聲明：** Task Progress 是獨立社群專案，並非 OpenAI 官方產品。使用者須自行管理 ChatGPT／Codex 訂閱、帳號權限、API／Tunnel 使用權及組織政策。自訂 MCP 寫入權限與介面支援依帳號而異。本專案不保證實際帳單或訂閱額度下降、精確剩餘時間、所有宿主相容或服務不中斷。預覽版及自行部署服務請依自身需求與風險使用。

目前 Web Chat v0.3.5 已有實際帳號回報與顯示截圖，但不等同所有版面、重開機、Watchdog、新對話都完成驗收；桌面版也不是官方原生側欄。未宣稱已上架商店或可一鍵完成所有雲端設定。

## 其他

### 輸入框上方的進度元件

若要用瀏覽器追蹤某個本機 Codex 對話，執行 `node composer-preview.mjs YOUR_LOCAL_THREAD_ID`，開啟印出的本機網址，可切換回報模式。[本機預覽手冊](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.md#本機瀏覽器預覽)。

### 技術文件與支援

[本機回報規則](REPORTING.md#繁體中文) · [CLI 技術細節](docs/combined-statusline.md) · [網頁架構、版本變更及測試](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/web-development.md) · [問題回報](https://github.com/elvis-ntu/codex-task-progres/issues)

靈感來自 [Claude Code Task Progress](https://github.com/elvis-ntu/claude-code-task-progress)。
