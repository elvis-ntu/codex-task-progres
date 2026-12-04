# 在 ChatGPT 網頁安裝 myGPT Task Progress Bar

[回首頁](../README.zh-TW.md) · [English](web-persistent-progress.en.md) · [常見問題](web-chat-faq.zh-TW.md)

**main 統一安裝來源，Native Session 預覽功能：** myGPT Task Progress Bar v0.4.17（所有自有元件同版）。Windows／Chrome、Edge。新對話不需貼配對文字，但仍取決於 ChatGPT 是否載入並呼叫 MCP。舊版 Eco／Detailed 與可見配對設定請參考 [v0.3.7 歷史手冊](https://github.com/elvis-ntu/codex-task-progres/blob/03f4a20457d2d2a5e74b67d963eccfeec94b5936/docs/web-persistent-progress.md)。

## 1. 準備與安裝

需要 Node.js 20.12+、Git、Windows PowerShell 5.1、可安裝未封裝擴充套件的 Chrome／Edge，以及允許自訂 MCP 寫入工具的 ChatGPT 工作區。請依本頁下方逐欄教學準備自己的 Tunnel ID、Runtime API Key 及官方 [Tunnel Client](https://github.com/openai/tunnel-client/releases/latest)。不要將金鑰提供給作者或貼到對話。

新使用者下載 main 分支：

```powershell
git clone --branch main https://github.com/elvis-ntu/codex-task-progres.git task-progress-live
cd task-progress-live
npm run build:web-extension
```

已安裝舊版或預覽版請沿用原資料夾，不必重新 clone。到 `edge://extensions/` 或 `chrome://extensions/`，啟用開發人員模式，載入 `dist/web-extension`，固定 myGPT Task Progress Bar 圖示並重新整理 ChatGPT。

### 首次設定 Tunnel 與 MCP（逐欄教學）

本專案建議每台獨立運作的電腦使用自己的 Tunnel、Runtime Key 及 ChatGPT 外掛。命名範例如下，已正常運作的公司電腦不需改名或重新建立。

| 欄位 | 家用電腦 | 公司電腦 |
| --- | --- | --- |
| Tunnel Name | `Task-Progress-Home` | `Task-Progress-Office` |
| Runtime API Key Name | `Task-Progress-Home-Runtime` | `Task-Progress-Office-Runtime` |
| ChatGPT MCP Name | `Task Progress Live - Home` | `Task Progress Live - Office` |

**A. 建立 Tunnel**

1. 開啟 [Platform Tunnel 設定](https://platform.openai.com/settings/organization/tunnels)，選擇有權限的組織，按新增 Tunnel。
2. Name 填 `Task-Progress-Home`；若有 Description，填 `Task Progress Live - Home PC`。
3. 關聯管理此 Tunnel 的 Platform 組織與實際使用 ChatGPT 的工作區。公司與家用電腦的不同 Tunnel 不必互相取代。
4. 複製系統產生的 `tunnel_...` ID，稍後在本機安裝器輸入。不是名稱，也不是金鑰。

**B. 建立 Runtime Key**

1. 開啟 [Platform API Keys](https://platform.openai.com/api-keys)，選擇正確的組織及適當專案，建立名稱為 `Task-Progress-Home-Runtime` 的專用金鑰。
2. 組織層級 Tunnel RBAC：建立或修改需 Tunnels Read + Manage；執行客戶端或在 ChatGPT 選取 Tunnel 需 Tunnels Read + Use。Runtime Key 必須具有有效的執行權限，無須 Admin API Key 或 Manage。若權限選項未出現，請組織管理員設定，不要以全權限金鑰繞過。
3. 金鑰只留在本機，不貼到 ChatGPT、GitHub、截圖或指令參數。

**C. 回到安裝器**

| 安裝器提示 | 填寫內容 |
| --- | --- |
| Full path to tunnel-client.exe（手動版才可能詢問） | 已解壓縮的官方執行檔完整永久路徑；自動下載版不必重複下載 |
| Existing tunnel ID | A 步驟取得的 `tunnel_...` |
| Runtime API key (input hidden) | B 步驟取得的金鑰（貼上時不顯示屬正常） |

逐欄輸入後按 Enter。現有 Windows 管理式安裝器以 DPAPI 保存金鑰，自行啟動 Relay 及 Tunnel Client，使用 `http://127.0.0.1:8789/mcp`；不需手動再啟動一個 Tunnel Client。例行更新保留有效金鑰。確認 Relay、TunnelHealth、TunnelReady 為 True 再設定 ChatGPT。

**D. 建立 ChatGPT MCP 外掛**

開啟 [ChatGPT Plugins](https://chatgpt.com/plugins)，選正確工作區，按＋／新增自訂 MCP Server。若工作區要求管理員核准，依規定取得授權。

| 欄位 | 家用電腦範例 |
| --- | --- |
| Name | `Task Progress Live - Home` |
| Description（若有） | AI 工作項目與即時進度條（家用電腦） |
| Connection | Tunnel |
| Tunnel | `Task-Progress-Home` 或 A 的實際 Tunnel ID |
| Authentication（若有） | 本專案 Relay 沒有獨立 OAuth；在已授權私有 Tunnel 與工作區內選 No authentication／None。若組織要求額外驗證，不得繞過。 |

不要在 MCP 欄位貼 Runtime Key 或將本機 127.0.0.1 當成公開 MCP 網址。閱讀風險提示並建立外掛，檢查探索出的工具包含 `report_task_progress` 與 `connect_task_progress`。依下文啟用 Native Session，選 Balanced，並在新對話明確選取家用外掛執行多步驟工作。不要假定 ChatGPT 會自動選擇所在的電腦。

若 Tunnel 不在清單中，先核對工作區關聯及 Tunnels Read + Use 權限，不必重裝。以上依 [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) 與 [ChatGPT 自訂 MCP 指引](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) 核對；登入後的欄位文字可能因帳號及介面版本不同。

## 2. 啟動 Windows Relay 與 Tunnel

先停止自行啟動的舊 myGPT Task Progress Bar 服務（不要終止不相關的 Node 程序）。在原專案目錄：

```powershell
.\Install-AutoStart.cmd
.\Check-Connection.ps1
```

安裝器會補齊相依套件，使用你自己的 Tunnel 設定，在 Windows 登入後自動執行 Relay 與官方 Tunnel Client。預期 Relay、TunnelHealth、TunnelReady、AutoStart 為 True；本機成功不代表 MCP 已連線。

## 3. 一次性啟用 Native Session

**如何取得擴充套件 ID？（首次設定／搬移安裝目錄）** 在實際使用 ChatGPT 的 Edge 設定檔開啟 `edge://extensions/`（Chrome 使用 `chrome://extensions/`），啟用開發人員模式（若政策允許），找到 **myGPT Task Progress Bar**。複製卡片中 `ID:` 後面的完整 32 個小寫英文字母；若卡片未顯示 ID，可開啟 Details／詳細資料。也可以在 myGPT Task Progress Bar 的「進階設定」按「複製擴充套件 ID（非金鑰）」。

![Edge 實際管理頁：myGPT Task Progress Bar 卡片的 ID 位於描述下方](product/edge-extension-id.webp)

*實際 Edge 截圖（v0.4.12）。圖中的 ID 只是範例，請複製自己目前啟用的擴充套件 ID；不是 API Key、Tunnel ID 或本機憑證。*

在正式 Relay 安裝目錄執行：

```powershell
.\Enable-NativeSession.cmd
Invoke-RestMethod http://127.0.0.1:8789/health -TimeoutSec 3 | Format-List
```

依指示輸入擴充套件 ID。確認 `nativeSession: True`。若服務剛啟動，稍後再查健康狀態；不用重裝。接著開啟 ChatGPT 的 myGPT Task Progress Bar 工具列 popup，直接點 Balanced 或 Detailed。若缺少瀏覽器權限，擴充套件會開啟正式設定頁；點「允許瀏覽器連線」並核准瀏覽器權限即可。不需另按儲存。

成功後全域自動配對開啟、所選的 Balanced 或 Detailed 模式、本機 URL `http://127.0.0.1:8789`、Native Session 啟用，舊版兩項文字附加選項關閉。若某個舊對話有個別設定，可按「此對話改用全域設定」。不需要複製憑證。

**搬移／清理重複安裝：** 固定使用一個 Git checkout，不要每次更新在兩個目錄間複製擴充套件。普通更新請保留原載入目錄及 ID，建置後 Reload。若刻意改用另一個目錄，先停用舊擴充套件、從新目錄載入 `dist/web-extension`，確認 Details 顯示的載入路徑與新 ID，並在正式 Relay 安裝目錄執行 `Enable-NativeSession.cmd`，貼上目前啟用的 ID。若 Relay 安裝目錄也改變，先依安裝手冊更新 Windows 啟動器。搬移可能建立新的擴充套件 ID／儲存區，舊對話配對不保證沿用；先以新對話完成實際工作列驗收，確認 CLI／桌面面板未引用舊目錄且已備份未提交修改，再移除舊副本。保留 `%LOCALAPPDATA%\CodexTaskProgressLive` 內的宿主及授權資料。

**驗收：** 瀏覽器允許連線只是授權步驟，並不代表 Native Session 已儲存或工作列已連線。回到實際的 ChatGPT 對話頁重新整理，從工具列開啟 myGPT Task Progress Bar，選 Balanced 或 Detailed。連線診斷的 `globalSaved`、`globalEnabled`、`native` 及 `hasNativeCredential` 應為 true；在支援的既有對話再確認 `composer.mounted` 與實際任務快照。若在擴充套件設定分頁本身執行診斷，`unsupported-route` 或 `content-script-unreachable` 可能只是因為該分頁不是 ChatGPT，不能作為對話連線驗收。

**切換回報模式：** 直接點選 **停用、Eco、Balanced 或 Detailed**，背景程序立即儲存，不需要按確認。切換或暫停均保留既有 Native 授權與對話讀取識別。已停用的本機舊設定，點 Balanced 或 Detailed 預設透過 Native 啟用；仍啟用的舊版配對保留原連線方式，可於進階設定選 Native。缺少瀏覽器權限時才開啟正式設定頁進行必要的授權。進階設定及連線診斷預設收合。Detailed 需 Relay v0.4.10-experimental 以上。個別對話設定仍優先。[一鍵設定說明](quick-settings.md)。

## 4. 在 ChatGPT 加入 MCP

依 [OpenAI 自訂 MCP 連接指引](https://help.openai.com/zh-hant/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)，在有權限的 ChatGPT 工作區新增 Task Progress Live，使用自己的 Secure MCP Tunnel，指向同一個 Relay 的 `http://127.0.0.1:8789/mcp`。依平台要求完成安裝或管理員核准。應有 `report_task_progress`（channel 可省略）及 `connect_task_progress`。若之前已建立舊版 MCP 工具，更新 Relay 後需要在工具管理介面重新整理工具定義。只更新圖示則不需要重新整理 MCP。

開啟一般新對話，直接提出多步驟需求。若宿主未載入工具，必要時用 @ 選取 Task Progress Live。首次握手元件顯示 connected 後，ChatGPT 訊息輸入框正上方的面板應取得真實的工作項目。Edge／Chrome 不需要右側面板；勿與 Windows Codex Desktop 伴隨面板混淆。簡單問答或沒有回報的工作可只顯示計時。

## 5. 更新與維護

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

| Windows 服務操作 | 指令 |
| --- | --- |
| 例行 Git 更新 | `.\Update-Live.ps1` |
| 啟動 | `.\Start-Live.ps1` |
| 停止 | `.\Stop-Live.ps1` |
| 重新啟動 | `.\Restart-Live.ps1` |
| 診斷 | `.\Check-Connection.ps1` |
| 更新啟動器／圖示 | `.\Install-AutoStart.cmd` |
| 移除登入自啟 | `.\Uninstall-AutoStart.ps1` |

**只重啟常駐服務：** 在正式安裝目錄且沒有工作進行時執行 `.\Restart-Live.ps1`。它先核對目前安裝路徑，再等待受管理的服務停止並確認正確 Relay 版本重新啟動。不更新程式、不重新註冊排程、不改金鑰。重啟後重新整理 Edge 的 ChatGPT 對話頁。

## 6. 驗收與問題排除

### MCP SSE probe HTTP 429，進度條顯示 No progress report

2026-12-04 家用電腦回報：輸入框上方已顯示進度面板，但工具回報失敗；本次對話實際呼叫 MCP 時收到 `McpServerError: MCP SSE probe returned 429 from openai.org`。這證實探測被拒絕，不證明本機 Relay、特定 Tunnel 配額或全站故障是根因。

1. 不重裝、不重建 Tunnel、不更換金鑰，不連續密集重試工具。
2. 從 Windows 系統匣檢查 Relay、TunnelHealth、TunnelReady、NativeSession；必要時開啟本機 `http://127.0.0.1:8790/healthz` 與 `http://127.0.0.1:8790/readyz` 確認 Tunnel 狀態。若本機異常，先依診斷處理對應元件。
3. 若本機正常，核對 ChatGPT 選擇正確電腦的 MCP 外掛；查 [OpenAI Status](https://status.openai.com/)。狀態頁無事故不代表個別連線正常。
4. 如回應提供 Retry-After，依其指示再試；否則避免短時間連續重試。若仍持續 429，保留已遮蔽的錯誤文字、發生時間、工作區及 Tunnel 識別資訊，透過 OpenAI 支援排查。官方 [Tunnel 文件](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) 說明預設 MCP 流量限制；此處尚未確認觸發了哪個限制。
5. 必須實際收到成功的 MCP 回報並顯示真實工作項目，才算端對端驗收完成。僅出現計時或 No progress report 不算完成。

2026-12-02：實際新視窗、新對話已成功自動配對並顯示 3/3、100% 與個別時間。[實機截圖](product/web-native-20261202.zh-TW.webp)。後續重開機測試僅確認 MCP 回報成功，尚未確認網頁顯示，系統匣與診斷視窗 Tunnel 狀態亦不一致。請重新診斷並參考 [重開機排除 Q&A](web-chat-faq.zh-TW.md)；重開機、多輪及並行隔離等仍需端對端驗收。先看 [Web Chat Q&A](web-chat-faq.zh-TW.md)，不必為每個故障重新安裝。

[技術設計與限制](native-session-pairing.md) · [舊版手冊](https://github.com/elvis-ntu/codex-task-progres/blob/03f4a20457d2d2a5e74b67d963eccfeec94b5936/docs/web-persistent-progress.md) · [問題回報](https://github.com/elvis-ntu/codex-task-progres/issues)

**Relay v0.4.8-experimental（2026-12-03）：** 修正服務重啟遺失 Native Session 配對的可重現缺陷。既有 Windows 管理式安裝沿用原本安裝金鑰，在 `%LOCALAPPDATA%\CodexTaskProgressLive\native-bindings.v1` 加密並驗證配對摘要。更新原本的專案目錄後，在沒有工作進行時從系統匣重啟管理服務。第一次成功的 Native Session 握手會建立恢復檔；之後可恢復尚未逾期且相符的配對。新的 Session 或宿主變更 Session ID 時須經新的授權握手，不覆蓋有效活動配對或不同帳號。工作項、提示詞、原始識別資訊及一次性票券皆不寫入磁碟。該 Relay 歷史版本當時的擴充套件為 v0.4.7。聚焦 Node 與本機 HTTP 測試已通過；Windows／Edge 實際重開機驗收仍待完成。


**Relay v0.4.9-experimental（2026-12-03）：** 沙盒實測後補強斷線恢復。工作中途重啟導致基準快照遺失時，回報端會收到 RECOVERY_REQUIRED，必須用同一 turn ID、sequence 0 重送完整且已驗證的工作清單。沒有收到握手確認時，90 秒後的下一次回報可再次要求連線；未建立連線且沒有進行中的握手時，結束回報也會要求連線。任務內容仍不寫入磁碟。更新原本的專案並在空閒時重啟管理服務；必要時更新 MCP 工具定義。該 Relay 歷史版本當時的擴充套件為 v0.4.7。實際測試及限制見 [沙盒驗證紀錄](sandbox-recovery-verification.md)。

**驗收證據：** 12 月 2 日實際 Edge 新對話曾顯示 3/3 與 100%。12 月 3 日 v0.4.9 在重開機前成功保存已驗證配對；使用者回報重開機後，同一對話四次 MCP 回報均為 OK，沒有重新呼叫 connect。這支持該環境的自動配對及回報恢復，但本輪重開機後畫面呈現與全新對話仍未取得驗收證據。Native Session 仍是預覽功能；Windows 桌面面板不是官方原生側欄。 [完整 Windows 安裝與恢復驗證](windows-deployment-verification.md).

**瀏覽器安裝驗收：** 擴充套件 v0.4.10 將背景 worker 與依賴整合為內容雜湊命名的檔案；Relay 維持 v0.4.10-experimental。原版 v0.4.9 與候選版 v0.4.10 都在 Chromium 管理頁確實 Reload、再重新整理對話後通過真正安裝擴充套件的測試。此改動是防止沿用舊 worker 的保障，不是已證明先前使用者實機失敗的唯一根因。驗收使用實際設定頁操作、Native Messaging（Linux 測試主機）、正式 MCP HTTP Relay 與 widget，以及合成 ChatGPT 頁面。詳見 [瀏覽器安裝驗收證據](installed-browser-verification.md)。

**設定恢復（v0.4.11 起）：** 全域與 Native Session 已啟用但本機憑證缺少或失效時，可在保留既有讀取識別、原授權及本機權限的前提下自動驗證恢復；自動恢復不覆寫使用者設定。若舊版已停用全域設定，直接點 Balanced 或 Detailed 即可透過既有本機宿主啟用；已啟用的舊版配對可於進階設定切換 Native。個別停用與明確配對仍優先。面板將顯示實際配對失敗原因。本版 Relay 與產品版本一致。[驗證證據](native-settings-recovery-verification.md)。
