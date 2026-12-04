# myGPT Task Progress Bar｜AI 即時任務進度

> **命名候選版（v0.4.17）：** 依維護者指定名稱調整產品介面。這是獨立社群專案，並非 OpenAI 官方產品或經其背書。公開發行及商店上架前須確認 [OpenAI 品牌指引](https://openai.com/zh-Hant/brand/)； 這個候選名稱仍包含 GPT，尚未確認可公開發行。既有 ChatGPT MCP 應用程式名稱（Task Progress Live / Home）、安裝 ID 與連線設定不會因本機升級自動改名。

> **公開產品化計畫（2026-12-04）：** 目前為開發者預覽版，不是已驗收的傻瓜安裝產品。[家用安裝事件檢討、單一安裝入口與免手填金鑰的公開版路線圖](docs/installation-productization.zh-TW.md)。

**不必再問 AI「做到哪裡了？」讓進度一直在你眼前。**

**最新版本：myGPT Task Progress Bar v0.4.17｜main 統一安裝來源** · [舊版 v0.3.7（歷史版本）](https://github.com/elvis-ntu/codex-task-progres/tree/03f4a20457d2d2a5e74b67d963eccfeec94b5936) · [Web Chat Q&A](docs/web-chat-faq.zh-TW.md)


[English](README.md) · [安裝與更新](#安裝與更新) · [各平台功能](#各平台安裝設定與功能) · [Token 用量](#token-用量預估) · [隱私安全](#隱私安全與免責聲明)

無論你在終端機開發程式、使用 Codex 桌面 App，還是在 ChatGPT 網頁執行長時間研究，myGPT Task Progress Bar 都能讓目前工作、完成項目、進度條與經過時間清楚可見。不必反覆捲動對話找資訊，也不用一直追問 AI。

<p align="center"><a href="docs/product/platforms.webp"><img src="docs/product/platforms.webp" alt="myGPT Task Progress Bar 支援 CLI、Desktop 與 Web Chat 三個平台" width="760"></a></p>

<table>
<tr>
<th width="33%">Codex CLI</th>
<th width="33%">Codex Desktop（Windows）</th>
<th width="33%">ChatGPT Web Chat</th>
</tr>
<tr>
<td align="center" valign="top"><a href="docs/product/cli-footer.zh-TW.svg"><img src="docs/product/cli-footer.zh-TW.svg" alt="Codex CLI 頁腳：任務進度與使用量" width="300"></a></td>
<td align="center" valign="top"><a href="docs/windows-progress.png"><img src="docs/windows-progress.png" alt="Windows 桌面 Codex 浮動進度面板" width="300"></a></td>
<td align="center" valign="top"><a href="docs/product/web-native-20261202.zh-TW.webp"><img src="docs/product/web-native-20261202.zh-TW.webp" alt="12 月 2 日 ChatGPT 網頁實機截圖：三項任務完成，11 秒，100%" width="300"></a></td>
</tr>
<tr>
<td align="center">終端機整合式進度列</td>
<td align="center">Windows Codex 視窗右側（可移動的伴隨面板）</td>
<td align="center">輸入框上方的常駐進度條</td>
</tr>
</table>

*點擊圖片可放大。CLI 為實機截圖加上繁體中文進度文字；Desktop 為現有 Windows 伴隨面板原圖；Web Chat 為 2026-12-02 Native Session 實機驗收截圖（3/3 項、11 秒）。[原圖與圖片說明](docs/product/screenshots.md)。*

**一個專案，三種工作環境。** 網頁預覽版原始碼同時包含 CLI Plugin、Windows 桌面面板及瀏覽器擴充套件。你可以在同一台電腦安裝並同時使用三種介面，各自追蹤對應的工作來源；並非跨平台自動同步同一個對話的進度。

## 安裝與更新

### 下載

| 版本 | 包含功能 | 下載 |
| --- | --- | --- |
| **統一原始碼（所有平台）** | myGPT Task Progress Bar v0.4.17: CLI、Windows 浮動面板及登入自啟管理、Chrome／Edge Native Session 預覽版 | [下載原始碼 ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip) · [main 分支](https://github.com/elvis-ntu/codex-task-progres/tree/main) |

準備 [Node.js](https://nodejs.org/) 20.12 以上；若使用 Git，再安裝 [Git](https://git-scm.com/)。將專案保留在固定目錄，新電腦若要使用三平台版本：

```powershell
git clone --branch main https://github.com/elvis-ntu/codex-task-progres.git task-progress
cd task-progress
```

也可以下載對應 ZIP，解壓縮後在該資料夾開啟終端機。接著依下方各平台說明，設定你想使用的功能。不需要另外申請付費的 myGPT Task Progress Bar 帳號。

### 已安裝，如何更新？

**已安裝 Windows 管理式 Web Chat：** 請更新 Windows 實際啟動的專案目錄，不要另外下載一份。先確認本機修改已妥善保留，並在沒有工作進行時執行。第一次 pull 是取得更新腳本，之後可直接執行更新腳本。

```powershell
$root = (Get-Content "$env:LOCALAPPDATA\CodexTaskProgressLive\settings.json" -Raw | ConvertFrom-Json).Root
Set-Location -LiteralPath $root
git status --short
# 確認本機修改已妥善保留後再繼續
git pull --ff-only
if ($LASTEXITCODE -eq 0) { .\Update-Live.ps1 }
```

更新腳本會檢查排程路徑、分支、工作樹、Git 更新、相依套件、恢復與診斷測試、擴充套件建置，以及實際執行的 Relay 版本。任何失敗即停止，不會自行 stash 本機修改或重新註冊排程。**例行更新不用重新輸入金鑰或移除擴充套件。** 完成後 Reload 同一個原本安裝的擴充套件（v0.4.17），重新整理 ChatGPT，執行 .\Check-Connection.ps1。CheckoutMatchesConfiguration、ScheduleMatchesConfiguration、RelayVersionMatches 應為 True。本版所有自有元件以 v0.4.17 發行。此腳本僅適用受管理的 Git checkout；ZIP 安裝不可從另一個 Git 目錄執行。

**v0.4.17 命名候選版（2026-12-04）：** 統一產品顯示名稱為 myGPT Task Progress Bar；所有自有元件同版。保留安裝識別碼、MCP 工具名稱、瀏覽器 ID、排程及憑證。ChatGPT 平台管理的外掛名稱仍需獨立設定；公開發布前確認品牌規範。

**v0.4.16 預覽版（2026-12-04）：** Task Progress 採用單一產品版本。Codex CLI 外掛與 MCP、Desktop 伴隨面板、Windows 常駐程式、Relay 及 Web 擴充套件皆由同一個版本發行。根目錄 `package.json` 為版本來源；建置及套件測試會拒絕版本不一致。診斷只在實際執行元件不同版或未驗證時標示差異。MCP 協定日期、最低相容版本、第三方 Tunnel Client 與 ChatGPT 平台管理的應用程式版本不是 Task Progress 產品版號，不改動它們。保留原本的安裝路徑、瀏覽器 ID、金鑰與配對。此版不代表統一安裝器或 Windows 實機驗收已完成。

**v0.4.15 預覽版（2026-12-04）：** 對應 [PR #16](https://github.com/elvis-ntu/codex-task-progres/pull/16) 已合併的進度凍結修正。即使宿主暫時閒置，也接受同一輪真實任務與計數更新；未收到終態則明確標示。修正原先漏升版號的問題。此次只更新 Web 套件版本，Relay 維持 v0.4.10-experimental、CLI 維持 v0.4.0；保留同一擴充套件 ID 與既有授權。PR #16 五組 CI 已通過，實際 ChatGPT/Windows 驗收仍需獨立確認。

**v0.4.14 預覽版（2026-12-03）：** 瀏覽器設定選單直接讀取實際載入的 manifest 版本，不再寫死版號。Windows 系統匣顯示常駐程式啟動時的套件版本及健康端點回傳的實際 Relay 版本；`Check-Connection.ps1` 比對原始碼與建置後的擴充套件版本，但不能據此判定 Edge 實際載入哪個套件。Relay 協定版本維持 v0.4.10-experimental。請在空閒時更新同一個已註冊的專案，再 Reload 原擴充套件並重新整理 ChatGPT。本次維護不改 MCP 工具格式或回報規則。Popup 初始化聚焦測試已通過，Windows 與實際安裝瀏覽器驗收另行確認。

**v0.4.13 預覽版（2026-12-03）：** 修正工具授權暫停後工作清單遭淘汰的可重現缺陷，保留最後確認的資料，收到有效任務變更或結束回報才更新；區分未回報的回合與真實進度。Detailed 明確要求在可驗證的細項檢查點回報 `count: { done, total }`，並改善百分比與計數的欄位寬度。此次更新 MCP 回報指引，不改工具資料格式或 Relay 協定版本。更新後請 Reload 原本的擴充套件、重啟管理式 Relay（更新腳本會處理）、重新整理 Task Progress Live 的 MCP 工具定義，並重新整理 ChatGPT 頁面。原本安裝正常者不需重新輸入金鑰、變更擴充套件 ID 或重裝。詳見 [PR #14](https://github.com/elvis-ntu/codex-task-progres/pull/14) 與 Web Chat Q&A。候選版再次通過 22 項聚焦 Node 測試；真實 ChatGPT 授權恢復及 Detailed 細項顯示仍需實機驗收。本版尚不支援 Dot。

只有刻意搬移安裝目錄時，才在新目錄、無工作進行時執行 .\Install-AutoStart.ps1；原本有效的憑證與恢復檔會沿用。若 Windows 排程回報 0x80070005，需同一帳號的授權管理員權限；若管理政策不允許，請聯絡管理員，不刪除排程或繞過權限。

**只重啟常駐服務：** 在正式安裝目錄且沒有工作進行時執行 `.\Restart-Live.ps1`。它先核對目前安裝路徑，再等待受管理的服務停止並確認正確 Relay 版本重新啟動。不更新程式、不重新註冊排程、不改金鑰。重啟後重新整理 Edge 的 ChatGPT 對話頁。

**僅使用 Codex CLI／本機 Windows 面板：** 在原本的乾淨 Git checkout 執行 `git pull --ff-only`，成功後重新啟動 Codex 與本機面板。若需要更新相依套件，使用 `npm ci`；不需要 Tunnel 或 Web Chat 安裝器。ZIP 版本在原安裝目錄更新檔案，保留本機設定與配對。

[本機 Codex 完整手冊](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.md) · [ChatGPT 網頁完整手冊](docs/web-persistent-progress.md)

## 各平台安裝設定與功能

### 1. Codex CLI｜在終端機直接看進度

<a href="docs/product/cli-footer.zh-TW.svg"><img src="docs/product/cli-footer.zh-TW.svg" alt="Codex CLI 整合式任務進度列" width="820"></a>

顯示本輪經過時間、已完成里程碑、可信任務計數，同時保留可取得的原有狀態資訊，例如模型、Context、額度、Token、Git 分支。不需要架設雲端 Relay，也不需 Tunnel Runtime API Key。

需要 Codex CLI 0.171.0 以上及 Node.js 20.12 以上。在固定的專案目錄開啟 PowerShell：

```powershell
$progressRoot = (Get-Location).Path
codex plugin marketplace add $progressRoot
codex plugin add task-progress@codex-task-progress
codex mcp add task-progress -- node (Join-Path $progressRoot 'statusline.mjs')
codex features enable tui_extensions_statusline
```

重新啟動 Codex，輸入 `/statusline`，選擇 **Choose a status line provider**，再選 **myGPT Task Progress Bar**。依照[任務回報設定](REPORTING.md#繁體中文)設定使用者的 `AGENTS.md`，讓新對話沿用原生計畫或回報已驗證的里程碑。頁腳可用高度由 Codex 決定，窄終端可切換 compact 模式。

[macOS／Linux 指令、完整設定與故障排除](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.md#cli-自訂進度條)

### 2. Codex Desktop｜讓進度跟著工作視窗

<img src="docs/windows-progress.png" alt="Windows 桌面浮動面板：任務進度及預估剩餘時間" width="480">

將可移動的 Windows 伴隨進度面板放在 **Codex Desktop 視窗右側**，可置頂或跟隨指定的 Codex 視窗。讀取本機 Codex 工作紀錄，顯示任務狀態、計時及已回報的進度；有足夠已完成任務的時間資料時，也可估算剩餘時間。

需要 Windows PowerShell 5.1 與 Node.js 20.12 以上。在專案目錄雙擊 `Start-Codex-Progress.cmd`，或使用下列指令：

```powershell
# 先試用示範畫面
.\Start-Codex-Progress.cmd -Demo

# 關閉示範後，開始追蹤實際工作
.\Start-Codex-Progress.cmd
```

可選擇指定的本機對話，或跟隨最近工作中的對話。按「跟隨視窗」後切換至 Codex Desktop 視窗，再拖曳面板到偏好的右側位置；跟隨模式會在目標視窗範圍內保留相對位置。「置頂」可保持面板可見。目前是獨立伴隨視窗，沒有取代官方桌面原生側欄；若雲端工作沒有對應本機 Codex 紀錄，這個面板無法追蹤。

[完整 Windows 桌面版安裝手冊](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.md#windows-浮動進度視窗)

### 3. ChatGPT Web Chat｜輸入框上方的即時進度

<a href="docs/product/web-native-20261202.zh-TW.webp"><img src="docs/product/web-native-20261202.zh-TW.webp" alt="12 月 2 日 Native Session 實機驗收：輸入框上方 3/3 項完成、11 秒、100%" width="920"></a>

*2026-12-02 Native Session 新視窗、新對話實機畫面，裁切保留進度面板與輸入框，未修改任務數量及計時。*

<img src="web-extension/icons/icon-128.png" width="72" alt="透明圓角時鐘與進度條圖示">

**顯示位置：** ChatGPT 訊息輸入框正上方。Edge／Chrome 不需要獨立的右側面板；Windows 系統匣圖示負責背景服務管理，不是任務進度面板。

**Native Session（預覽版 v0.4.17）**：一次設定，普通新對話不需貼上配對指令或金鑰。2026-12-02 已在實際 Edge 新視窗、新對話成功連線，看到 3/3 工作項、個別計時及 100% 結束狀態（11 秒）。此截圖早於後續 Windows 重開機測試。ChatGPT 仍決定 MCP 是否可用及每輪是否呼叫；多輪及並行對話隔離仍待實機驗收。

**安裝與使用：** 先建置並載入擴充套件，使用自己的 Secure MCP Tunnel 安裝 Relay，執行 Enable-NativeSession.cmd，再直接點選工具列中的 Balanced 或 Detailed，只有缺少瀏覽器權限時才授權。確認 ChatGPT MCP 提供兩個新版工具。首次設定後直接提出工作需求，若宿主未載入 MCP，必要時用 @ 選取。Native Session 支援本機 Balanced 與 Detailed；Eco 僅顯示計時。

**如何取得擴充套件 ID？（首次設定／搬移安裝目錄）** 在實際使用 ChatGPT 的 Edge 設定檔開啟 `edge://extensions/`（Chrome 使用 `chrome://extensions/`），啟用開發人員模式（若政策允許），找到 **myGPT Task Progress Bar**。複製卡片中 `ID:` 後面的完整 32 個小寫英文字母；若卡片未顯示 ID，可開啟 Details／詳細資料。也可以在 myGPT Task Progress Bar 的「進階設定」按「複製擴充套件 ID（非金鑰）」。

![Edge 實際管理頁：myGPT Task Progress Bar 卡片的 ID 位於描述下方](docs/product/edge-extension-id.webp)

*實際 Edge 截圖（v0.4.12）。圖中的 ID 只是範例，請複製自己目前啟用的擴充套件 ID；不是 API Key、Tunnel ID 或本機憑證。*

**搬移／清理重複安裝：** 固定使用一個 Git checkout，不要每次更新在兩個目錄間複製擴充套件。普通更新請保留原載入目錄及 ID，建置後 Reload。若刻意改用另一個目錄，先停用舊擴充套件、從新目錄載入 `dist/web-extension`，確認 Details 顯示的載入路徑與新 ID，並在正式 Relay 安裝目錄執行 `Enable-NativeSession.cmd`，貼上目前啟用的 ID。若 Relay 安裝目錄也改變，先依安裝手冊更新 Windows 啟動器。搬移可能建立新的擴充套件 ID／儲存區，舊對話配對不保證沿用；先以新對話完成實際工作列驗收，確認 CLI／桌面面板未引用舊目錄且已備份未提交修改，再移除舊副本。保留 `%LOCALAPPDATA%\CodexTaskProgressLive` 內的宿主及授權資料。

**驗收：** 瀏覽器允許連線只是授權步驟，並不代表 Native Session 已儲存或工作列已連線。回到實際的 ChatGPT 對話頁重新整理，從工具列開啟 myGPT Task Progress Bar，選 Balanced 或 Detailed。連線診斷的 `globalSaved`、`globalEnabled`、`native` 及 `hasNativeCredential` 應為 true；在支援的既有對話再確認 `composer.mounted` 與實際任務快照。若在擴充套件設定分頁本身執行診斷，`unsupported-route` 或 `content-script-unreachable` 可能只是因為該分頁不是 ChatGPT，不能作為對話連線驗收。

**切換回報模式：** 直接點選 **停用、Eco、Balanced 或 Detailed**，背景程序立即儲存，不需要按確認。切換或暫停均保留既有 Native 授權與對話讀取識別。已停用的本機舊設定，點 Balanced 或 Detailed 預設透過 Native 啟用；仍啟用的舊版配對保留原連線方式，可於進階設定選 Native。缺少瀏覽器權限時才開啟正式設定頁進行必要的授權。進階設定及連線診斷預設收合。Detailed 需 Relay v0.4.10-experimental 以上。個別對話設定仍優先。[一鍵設定說明](docs/quick-settings.md)。

**首次設定 Tunnel？** 參考[逐欄位設定教學](docs/web-persistent-progress.md#首次設定-tunnel-與-mcp逐欄教學)，含家用／公司命名、Runtime 權限、MCP 欄位及 [HTTP 429 排查](docs/web-persistent-progress.md#mcp-sse-probe-http-429進度條顯示-no-progress-report)。

**[完整安裝與更新步驟](docs/web-persistent-progress.md) · [Web Chat 常見問題 Q&A](docs/web-chat-faq.zh-TW.md)**

Windows 常駐圖示與瀏覽器使用同系列藍色時鐘進度條；v0.4.7 放大圖案、減少留白，保留透明圓角，系統匣綠點表示 Relay 與 Tunnel 就緒，琥珀點表示等待或連線問題。這不是任務完成比例。更新 Windows 圖示需在空閒時重新執行 `.\Install-AutoStart.cmd`，沿用原本有效設定及憑證。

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
- **ChatGPT 網頁：** 擴充套件觀察輸入框與可見控制項，不讀取對話歷史或 Cookie；已回報的任務名稱及計數透過你自己的配對 Relay 傳送。請避免敏感任務名稱。Relay 於記憶體暫存進度，最後回報後最多 24 小時，程序重啟即清除。Native Session 的配對摘要則在本機加密保存。
- **Tunnel API Key：** Windows 安裝器由你在本機輸入自己的 Runtime API Key，使用 Windows DPAPI 加密保存，啟動時交給官方 Tunnel 子程序；不需要將金鑰交給作者。
- **配對安全：** 各對話配對碼是私人通道憑證，不是帳號 API Key；請勿分享，文件截圖已遮蔽。不要上傳敏感工作紀錄，也不要直接公開未受保護的 Relay。

**免責聲明：** myGPT Task Progress Bar 是獨立社群專案，並非 OpenAI 官方產品。使用者須自行管理 ChatGPT／Codex 訂閱、帳號權限、API／Tunnel 使用權及組織政策。自訂 MCP 寫入權限與介面支援依帳號而異。本專案不保證實際帳單或訂閱額度下降、精確剩餘時間、所有宿主相容或服務不中斷。預覽版及自行部署服務請依自身需求與風險使用。


## 其他

### 輸入框上方的進度元件

若要用瀏覽器追蹤某個本機 Codex 對話，執行 `node composer-preview.mjs YOUR_LOCAL_THREAD_ID`，開啟印出的本機網址，可切換回報模式。[本機預覽手冊](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/in-conversation.md#本機瀏覽器預覽)。

### 技術文件與支援

[本機回報規則](REPORTING.md#繁體中文) · [CLI 技術細節](docs/combined-statusline.md) · [網頁架構、版本變更及測試](https://github.com/elvis-ntu/codex-task-progres/blob/main/docs/web-development.md) · [問題回報](https://github.com/elvis-ntu/codex-task-progres/issues)

靈感來自 [Claude Code Task Progress](https://github.com/elvis-ntu/claude-code-task-progress)。

**Relay v0.4.8-experimental（2026-12-03）：** 修正服務重啟遺失 Native Session 配對的可重現缺陷。既有 Windows 管理式安裝沿用原本安裝金鑰，在 `%LOCALAPPDATA%\CodexTaskProgressLive\native-bindings.v1` 加密並驗證配對摘要。更新原本的專案目錄後，在沒有工作進行時從系統匣重啟管理服務。第一次成功的 Native Session 握手會建立恢復檔；之後可恢復尚未逾期且相符的配對。新的 Session 或宿主變更 Session ID 時須經新的授權握手，不覆蓋有效活動配對或不同帳號。工作項、提示詞、原始識別資訊及一次性票券皆不寫入磁碟。該 Relay 歷史版本當時的擴充套件為 v0.4.7。聚焦 Node 與本機 HTTP 測試已通過；Windows／Edge 實際重開機驗收仍待完成。


**Relay v0.4.9-experimental（2026-12-03）：** 沙盒實測後補強斷線恢復。工作中途重啟導致基準快照遺失時，回報端會收到 RECOVERY_REQUIRED，必須用同一 turn ID、sequence 0 重送完整且已驗證的工作清單。沒有收到握手確認時，90 秒後的下一次回報可再次要求連線；未建立連線且沒有進行中的握手時，結束回報也會要求連線。任務內容仍不寫入磁碟。更新原本的專案並在空閒時重啟管理服務；必要時更新 MCP 工具定義。該 Relay 歷史版本當時的擴充套件為 v0.4.7。實際測試及限制見 [沙盒驗證紀錄](docs/sandbox-recovery-verification.md)。

**驗收證據：** 12 月 2 日實際 Edge 新對話曾顯示 3/3 與 100%。12 月 3 日 v0.4.9 在重開機前成功保存已驗證配對；使用者回報重開機後，同一對話四次 MCP 回報均為 OK，沒有重新呼叫 connect。這支持該環境的自動配對及回報恢復，但本輪重開機後畫面呈現與全新對話仍未取得驗收證據。Native Session 仍是預覽功能；Windows 桌面面板不是官方原生側欄。 [完整 Windows 安裝與恢復驗證](docs/windows-deployment-verification.md).

**瀏覽器安裝驗收：** 擴充套件 v0.4.10 將背景 worker 與依賴整合為內容雜湊命名的檔案；Relay 維持 v0.4.10-experimental。原版 v0.4.9 與候選版 v0.4.10 都在 Chromium 管理頁確實 Reload、再重新整理對話後通過真正安裝擴充套件的測試。此改動是防止沿用舊 worker 的保障，不是已證明先前使用者實機失敗的唯一根因。驗收使用實際設定頁操作、Native Messaging（Linux 測試主機）、正式 MCP HTTP Relay 與 widget，以及合成 ChatGPT 頁面。詳見 [瀏覽器安裝驗收證據](docs/installed-browser-verification.md)。

**設定恢復（v0.4.11 起）：** 全域與 Native Session 已啟用但本機憑證缺少或失效時，可在保留既有讀取識別、原授權及本機權限的前提下自動驗證恢復；自動恢復不覆寫使用者設定。若舊版已停用全域設定，直接點 Balanced 或 Detailed 即可透過既有本機宿主啟用；已啟用的舊版配對可於進階設定切換 Native。個別停用與明確配對仍優先。面板將顯示實際配對失敗原因。本版 Relay 與產品版本一致。[驗證證據](docs/native-settings-recovery-verification.md)。
