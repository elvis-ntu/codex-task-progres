# ChatGPT Web Chat｜常見問題與使用指南

**家用安裝事件（2026-12-04）：** 若本機 Relay/Tunnel Ready 正常但收到 MCP 429，先核對所選 MCP 的實際 Tunnel 及工作區，不重裝。新的家用 MCP 已實際回報成功，舊路徑的 429 根因未確認。[完整事件、證據與產品化改善](installation-productization.zh-TW.md)。

[回產品首頁](../README.zh-TW.md) · [English](web-chat-faq.en.md) · [完整安裝步驟](web-persistent-progress.md)

**適用：** Windows + Chrome／Edge，Native Session 預覽版myGPT Task Progress Bar v0.4.17（所有自有元件同版）。舊版可參考 [v0.3.7 歷史手冊](https://github.com/elvis-ntu/codex-task-progres/blob/03f4a20457d2d2a5e74b67d963eccfeec94b5936/docs/web-persistent-progress.md)。

## 一次設定，日常使用

### Q：新對話一定要貼上設定文字或 Channel Key 嗎？

不用。Native Session 在本機一次性安裝及授權完成後，使用一般 ChatGPT 對話即可。當模型呼叫已載入的 Task Progress Live MCP，Relay 會建立工作階段；瀏覽器收到連線元件的配對請求後取得該對話的任務資料。你不需要把金鑰、指令或設定文字貼到對話裡。

首次安裝請依[完整安裝步驟](web-persistent-progress.md)設定 Windows Relay、Secure MCP Tunnel、自訂 MCP 與本機 Native Session。Native Session 支援本機 Balanced 與 Detailed；Eco 僅顯示計時並保留授權。

**切換回報模式：** 直接點選 **停用、Eco、Balanced 或 Detailed**，背景程序立即儲存，不需要按確認。切換或暫停均保留既有 Native 授權與對話讀取識別。已停用的本機舊設定，點 Balanced 或 Detailed 預設透過 Native 啟用；仍啟用的舊版配對保留原連線方式，可於進階設定選 Native。缺少瀏覽器權限時才開啟正式設定頁進行必要的授權。進階設定及連線診斷預設收合。Detailed 需 Relay v0.4.10-experimental 以上。個別對話設定仍優先。[一鍵設定說明](quick-settings.md)。

### Q：是否每次都要用 @ 選取 Task Progress Live？

在 2026-12-02 的實際 Edge 新視窗、新對話測試中，使用者沒有貼配對文字或金鑰，就完成連線、三項任務及 100% 結束回報。這證明此環境曾成功自動配對。

但是否讓 MCP 工具可用、是否在本輪呼叫工具，由 ChatGPT 及工作區政策決定。若新的複雜工作只有計時，請確認 Task Progress Live 可用；必要時透過 @ 選取它。擴充套件不會替使用者選取 App、送出訊息或注入隱藏指令。不能保證每個新對話、每一輪或每個帳號都自動呼叫 MCP。

### Q：應該如何測試？

使用一般新對話，輸入「測試進度條」，或請 AI 完成有三個可驗證步驟的工作。觀察連線元件是否顯示 `myGPT Task Progress Bar link v2: connected`，面板是否依序更新並在結束時顯示實際完成項目。簡單問答在 Balanced 模式通常不需回報任務，不應期待每個問題都有工作項。

2026-12-02 實機驗收：新視窗、新對話的面板顯示三個已完成工作項、個別計時、`Turn ended · 3/3 tasks complete · 100%`（面板 11 秒）。這是一次真實成功的證據，不代表已完成跨對話並行、多輪、所有瀏覽器版本或重開機驗收。

## 看懂進度條

### Q：各平台的進度條應該出現在哪裡？

| 平台 | 正確顯示位置 |
| --- | --- |
| Codex CLI | 終端機狀態列 |
| Windows Codex Desktop | 可移動的伴隨面板，通常放在 Codex 視窗右側；非原生側欄 |
| ChatGPT Web（Edge／Chrome） | 訊息輸入框正上方；不需要瀏覽器右側面板 |
| Windows 系統匣 | 服務健康狀態與控制，不是任務完成比例 |

[Web Chat 實機驗收截圖](product/web-native-20261202.zh-TW.webp)


| 畫面 | 意義 |
| --- | --- |
| 處理中 · 尚未收到任務回報（v0.4.13，Balanced／Detailed） | 已觀察到工作活動，但本輪尚無可用的任務回報；不能據此認定是工具漏呼叫或斷線，不捏造百分比 |
| Working，只有活動條與計時 | Eco 或僅計時狀態；百分比未知 |
| 工作項與綠色勾勾 | 已回報完成的項目 |
| 琥珀色活動條、— | 執行中，沒有可信的細項總數；不捏造百分比 |
| 50% tasks | 已完成工作項比例，不代表總工時完成一半 |
| Turn ended | 收到結束回報；未完成的項目仍應保持未完成 |
| Interrupted | 回報或本機宿主觀察判定已中斷；不是強制把全部改成完成 |
| Paired · waiting for MCP report | 本機設定已配對，尚未取得這次工作回報 |
| No progress report | 該輪沒有可用的任務回報 |
| Connection lost · last report | 目前無可用的即時資料，可能是請求失敗或快照消失；最後資料不是目前進度 |

### Q：為何只有 Working，沒有 Task？

先區分是否呼叫 MCP、是否成功握手、是否讀取到任務。圖片生成或其他工具可能沒有新的任務回報；簡單問答也不必額外回報。若 MCP 回傳 OK，仍須確認連線元件與面板真的收到資料。不能以工具回傳 OK 判定端對端成功。

### Q：為什麼選了 Detailed，畫面仍與 Balanced 類似？

Detailed 改變的是回報頻率及細項計數指引，不會憑空產生進度。模型必須送出已驗證的 `count: { done, total }`，面板才有細項完成數與百分比。例如已驗證三個檔案中的兩個，應顯示 `2/3` 與 `66%`；總數未知時仍保留活動條。v0.4.13 預覽版加強 Native Session MCP 對計數欄位與有意義細項更新的明確要求，並加寬數字欄位，避免 `100%` 及常見計數被截斷。AI 仍可能省略計數，擴充套件無法強制或捏造；目前資料格式是平面的任務清單加選配計數，不是巢狀子任務樹。較頻繁的回報可能增加 Token 用量。只更新擴充套件不會更新執行中的 Relay 或 ChatGPT 快取的 MCP 工具定義；需重啟 Relay 並重新整理工具定義。

聚焦測試：`node --test detailed-reporting.test.mjs`；安裝 Python Playwright 與 Chromium 後可執行 `python tests/detailed-metric-layout.py`（可透過 `CTP_BROWSER_PATH` 指定 Chromium 執行檔）。這是本機測試，不等於實際 ChatGPT 驗收。

### Q：為什麼同意 GitHub 或其他工具操作後，工作清單會消失？

已重現一個生命週期缺陷：當宿主停止按鈕消失超過 2.5 秒的閒置判斷時間、之後再次出現，舊邏輯可能將仍有效的 MCP 回合識別淘汰，後續回報也被忽略。v0.4.13 預覽版保留最後確認的工作清單，顯示「活動已恢復 · 最後確認的回報」，直到同輪收到真正變更的任務資料或結束回報。真正的新訊息或新的 MCP 回合識別仍會淘汰舊任務；計時增加不代表已取得新進度。此修正已驗證模擬宿主訊號的回歸測試，尚未完成實際 Edge 授權流程驗收。若仍發生，請保留授權前後不含金鑰的診斷結果，核對 Relay 回報狀態、任務數及面板任務數。

### Q：為何開始新的工作，畫面還顯示上一輪 100%？

上一輪完整工作項曾殘留，這是生命週期問題，不是本輪已完成。v0.4.5 修正了宿主忙碌訊號漏失、終止報告收到時本機觀察未結束的一個已重現情境。新版應在偵測到新工作時清除舊任務；未回報的工作只顯示計時。如果仍重現，請保留前後兩輪的截圖及診斷結果，這是尚需實機驗收的行為。

### Q：為什麼 Edge 與設定選單的版本不同，系統匣沒有版號？

**v0.4.17 命名候選版（2026-12-04）：** 統一產品顯示名稱為 myGPT Task Progress Bar；所有自有元件同版。保留安裝識別碼、MCP 工具名稱、瀏覽器 ID、排程及憑證。ChatGPT 平台管理的外掛名稱仍需獨立設定；公開發布前確認品牌規範。

**v0.4.16 預覽版（2026-12-04）：** Task Progress 採用單一產品版本。Codex CLI 外掛與 MCP、Desktop 伴隨面板、Windows 常駐程式、Relay 及 Web 擴充套件皆由同一個版本發行。根目錄 `package.json` 為版本來源；建置及套件測試會拒絕版本不一致。診斷只在實際執行元件不同版或未驗證時標示差異。MCP 協定日期、最低相容版本、第三方 Tunnel Client 與 ChatGPT 平台管理的應用程式版本不是 Task Progress 產品版號，不改動它們。保留原本的安裝路徑、瀏覽器 ID、金鑰與配對。此版不代表統一安裝器或 Windows 實機驗收已完成。

**v0.4.14 預覽版（2026-12-03）：** 瀏覽器設定選單直接讀取實際載入的 manifest 版本，不再寫死版號。Windows 系統匣顯示常駐程式啟動時的套件版本及健康端點回傳的實際 Relay 版本；`Check-Connection.ps1` 比對原始碼與建置後的擴充套件版本，但不能據此判定 Edge 實際載入哪個套件。Relay 協定版本維持 v0.4.10-experimental。請在空閒時更新同一個已註冊的專案，再 Reload 原擴充套件並重新整理 ChatGPT。本次維護不改 MCP 工具格式或回報規則。Popup 初始化聚焦測試已通過，Windows 與實際安裝瀏覽器驗收另行確認。

## 排除連線問題

### Q：Relay 正常，為何瀏覽器仍未連線？

在正在使用的 ChatGPT 分頁開啟擴充套件，按「重新檢查」及「複製診斷結果（不含金鑰）」。不要從 Edge 擴充套件管理頁面或 DevTools 分頁讀取目前對話狀態。依下表定位：

| 診斷 | 建議 |
| --- | --- |
| `healthHttp: 200`、`nativeRelay: true` | 本機 Relay 正常且已啟用 Native Session；不代表已連上 ChatGPT |
| `native: false` | 首次設定尚未完成或仍使用舊模式；依安裝手冊連接本機 Native Session |
| `native: true`、`nativeRelay: true`、`report: null` | 本機設定正常，但沒有快照；檢查 MCP 工具及握手 |
| `content-script-unreachable`、`no-message-receiver` | 確認正確的 ChatGPT 分頁，Reload 原擴充套件後重新整理網頁；檢查網站權限 |
| `frame-not-assistant` 或 `connector-*-mismatch` | 握手來源未通過驗證；更新相容版本並回報診斷，不要關閉安全檢查 |
| `frame-stale-route` | 過期 iframe 被拒絕；重新整理目前對話後再測 |
| `claim-rejected`、HTTP 401/403 | 本機配對授權或憑證可能不相符；檢查本機安裝，勿貼金鑰 |
| `accepted`、有快照但面板無任務 | 檢查目前分頁、面板任務數及本輪狀態 |
| `healthHttp` 無法取得 | 檢查背景服務與 Tunnel；先查本機健康，再檢查 ChatGPT |

### Q：連線元件一直顯示 waiting for browser？

`result received (metadata); waiting for browser` 代表連線元件已取得配對資訊，瀏覽器尚未確認。v0.4.4 修正了實際 Edge 使用的巢狀 Connector Sandbox 來源驗證；這不是 Relay 的安裝問題。先確認擴充套件已更新並重新整理網頁，查看 `nativeTrace.stage`。如果只是舊元件顯示 `Connecting Task Progress...`，也要確認 Relay 版本。不要手動取消 Origin 或跨對話隔離檢查。

### Q：如何確認本機 Relay？

在原本專案資料夾開啟 PowerShell：

```powershell
.\Check-Connection.ps1
Invoke-RestMethod http://127.0.0.1:8789/health -TimeoutSec 3 | Format-List
```

預期 Relay 回應 `ok: True`、`version: 0.4.17`、`nativeSession: True`。Windows 排程啟動為非同步，請在啟動後重新檢查，不要因第一次連線失敗立即重裝。

### Q：重開機後系統匣顯示就緒，但 Connection diagnostics 顯示 False，該怎麼辦？

兩個介面可能在不同時間讀取服務狀態，實際不一致原因尚未確認。12 月 2 日後續重開機測試中，`Relay=True`、`AutoStart=True`，診斷視窗的 `TunnelHealth=False`、`TunnelReady=False`、MCP Session 尚未驗證，但系統匣選單顯示 Relay 與 Tunnel 就緒。新 ChatGPT 對話的 MCP 初始回報、增量更新與結束回報均成功，但網頁面板尚未確認；不能當成端對端驗收通過。

1. Windows 登入啟動穩定後，重新開啟 **Connection diagnostics**，核對 Relay、TunnelHealth、TunnelReady、AutoStart。
2. 如果 Tunnel 持續異常，先檢查 **Open log folder**；在沒有工作進行時使用 **Restart managed services**。不要終止不相關的程序，也不必先重輸金鑰。
3. 開新 ChatGPT 視窗、新對話，提出真正的多步驟工作。確認連線元件顯示 `connected`、**輸入框正上方**的工作項即時更新及結束畫面。如果 MCP 回傳 OK 但沒有面板，保留不含金鑰的 popup 診斷及輸入框截圖。Edge 右側面板不列入驗收。

### Q：Service Worker 顯示 Inactive 是故障嗎？

不一定。Manifest V3 背景服務會在閒置時休眠。平常先使用內建診斷；只有進一步排錯時，才需在 edge://extensions/ 或 chrome://extensions/ 開啟 Service Worker Console。ChatGPT 頁面的 Console 與 Service Worker Console 不同，前者無法直接使用擴充套件的 chrome.tabs API。

### Q：為什麼 Edge 的 Native Host 使用 chrome-extension://？

Edge 是 Chromium 瀏覽器，Native Messaging 的擴充套件來源格式使用 `chrome-extension://<ID>/`，不是 `edge-extension://`。不用安裝 Google Chrome。Windows 的 Edge 註冊位置是 `HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\com.taskprogress.live`。

### Q：電腦有兩份程式，怎麼統一？

先在 `edge://extensions/` 的 myGPT Task Progress Bar 詳細資料確認目前載入路徑及 ID；在 PowerShell 用 `Check-Connection.ps1` 確認 Windows 實際啟動的 checkout。不要只比對版本，也不要反覆跨目錄複製。若要搬移，按[安裝手冊](web-persistent-progress.md)停用舊擴充套件、載入新目錄、註冊目前啟用的 ID、驗證新對話；確認 CLI、桌面面板無舊路徑引用及未提交修改已備份後，才移除舊副本。保留 `%LOCALAPPDATA%\CodexTaskProgressLive` 內的宿主與授權資料。

### Q：允許瀏覽器連線後，為什麼還是停用？

v0.4.12 的模式按鈕點選即儲存，沒有額外 Save。首次必要的瀏覽器權限只是允許呼叫本機宿主，還要成功取得憑證、驗證 Relay 並寫入設定。`globalSaved: false` 或 `globalEnabled: false` 表示尚未啟用；`native: false`、`hasNativeCredential: false` 則不能證明 Native Session 已建立。若跳出本機宿主錯誤，先確認 Edge 實際使用的 ID 及 Windows 註冊。

### Q：如何確認 Native Host 註冊的是正確 ID？

在 Edge 的擴充套件管理頁複製完整 ID（不是金鑰）。[圖文說明](web-persistent-progress.md#3-一次性啟用-native-session)。在正式 Relay checkout 執行：

```powershell
$id = Read-Host 'Paste the active Edge extension ID'
.\Check-Connection.ps1 -ExtensionId $id
```

`RequestedExtensionIdMatches` 及 `EdgeCurrentUserRegistrationMatches` 應為 True。這些欄位只驗證目前 Windows 帳號的 Edge 註冊、manifest 與執行檔存在；不保證實際宿主可啟動，也不涵蓋全部系統層級政策或登錄檔優先順序。ID 不符時才在正式 checkout 執行 `Enable-NativeSession.cmd`，輸入目前啟用的 ID。必要時使用同一 Windows 帳號的授權管理員權限。不要輸入金鑰。

### Q：診斷顯示 unsupported-route 或 no-message-receiver？

如果在擴充套件自己的設定分頁或管理頁讀取診斷，這可能是正常的：它不是 ChatGPT 對話頁。回到實際使用的 `chatgpt.com` 既有對話頁、重新整理，再從工具列開啟擴充套件。只有在正確對話頁仍無法取得 content script 時，才檢查 Reload、網站存取權限及實際載入的擴充套件。

### Q：如何只重啟 Windows 常駐程式？

**只重啟常駐服務：** 在正式安裝目錄且沒有工作進行時執行 `.\Restart-Live.ps1`。它先核對目前安裝路徑，再等待受管理的服務停止並確認正確 Relay 版本重新啟動。不更新程式、不重新註冊排程、不改金鑰。重啟後重新整理 Edge 的 ChatGPT 對話頁。

```powershell
.\Restart-Live.ps1
.\Check-Connection.ps1
```

`nativeSession: True` 和 `nativeRecovery: ready` 只證明本機 Relay 啟用與恢復檔狀態，不代表 Edge 已配對。實際輸入「測試進度條」，確認輸入框上方的工作項與百分比更新。MCP 的 `OK` 也不等同瀏覽器已呈現。

## 更新、安全與支援

### Q：如何更新？為什麼 Relay 和擴充套件的版本不同？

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

只有刻意搬移安裝目錄時，才在新目錄、無工作進行時執行 .\Install-AutoStart.ps1；原本有效的憑證與恢復檔會沿用。若 Windows 排程回報 0x80070005，需同一帳號的授權管理員權限；若管理政策不允許，請聯絡管理員，不刪除排程或繞過權限。

### Q：這些圖示和狀態代表什麼？

藍色時鐘與進度條是 myGPT Task Progress Bar 品牌圖示。v0.4.7 同時放大 Edge／Chrome 工具列及 Windows 系統匣的圖案，減少留白；圖示欄位的實際尺寸仍由作業系統及瀏覽器決定。瀏覽器圖示為透明圓角 PNG；Windows 系統匣使用同系列 ICO。綠點表示本機 Relay 與 Tunnel 就緒；琥珀點表示啟動、等待或連線異常。這個狀態點不是 AI 任務完成比例，也不代表 MCP 握手一定成功。

### Q：會增加 Token 或把我的金鑰送給開發者嗎？

計時、繪圖、輪詢不呼叫 AI；Balanced 的初始清單、主要里程碑與結束回報才有額外工具用量。實際 Token 取決於模型與任務，不應把 JSON 位元組估算當實際帳單。[回報用量測試](token-efficiency.md)。

本機安裝憑證由 Windows DPAPI 保護，透過授權的 Native Messaging 交給擴充套件；Tunnel Runtime API Key 由使用者自己管理。不要在對話、Issue 或公開日誌提供任何金鑰、票證或完整敏感工作內容。任務名稱等回報資料會經由你自己的 Relay；本機快照為暫存資料。

### Q：哪些情境還需要驗收？

新視窗的新對話已在一個實際 Edge 環境成功；後續重開機測試僅確認 MCP 回報成功，尚未確認瀏覽器面板；同一對話連續多輪、並行兩個對話的隔離、停止／中斷、無 MCP 回報的圖片生成、服務重啟、Chrome 及不同帳號仍需實機驗收。Native Session 是預覽功能，不是 OpenAI 官方保證的跨宿主配對 API。

回報問題請附上：擴充套件與 Relay 版本、是否新對話或後續輪次、連線元件狀態、面板截圖及不含金鑰的診斷結果。請將敏感任務名稱遮蔽。[GitHub Issues](https://github.com/elvis-ntu/codex-task-progres/issues)。

### Q：如何確認重開機恢復機制？

**Relay v0.4.8-experimental（2026-12-03）：** 修正服務重啟遺失 Native Session 配對的可重現缺陷。既有 Windows 管理式安裝沿用原本安裝金鑰，在 `%LOCALAPPDATA%\CodexTaskProgressLive\native-bindings.v1` 加密並驗證配對摘要。更新原本的專案目錄後，在沒有工作進行時從系統匣重啟管理服務。第一次成功的 Native Session 握手會建立恢復檔；之後可恢復尚未逾期且相符的配對。新的 Session 或宿主變更 Session ID 時須經新的授權握手，不覆蓋有效活動配對或不同帳號。工作項、提示詞、原始識別資訊及一次性票券皆不寫入磁碟。該 Relay 歷史版本當時的擴充套件為 v0.4.7。聚焦 Node 與本機 HTTP 測試已通過；Windows／Edge 實際重開機驗收仍待完成。

執行 `Invoke-RestMethod http://127.0.0.1:8789/health -TimeoutSec 3 | Format-List`。`nativeRecovery: empty` 表示尚無恢復檔；`ready` 表示已成功載入或寫入檔案，不代表特定對話已配對；`read-error` 或 `write-error` 表示本機恢復失敗；`memory-only` 表示未設定持久化路徑。先讓真正的多步驟任務成功回報，再於空閒時重啟管理服務，測試同一對話、新對話，最後實際重新開機。勿分享恢復檔或任何憑證。ChatGPT 工具可用性、iframe 握手與並行對話仍需實機驗收。


**Relay v0.4.9-experimental（2026-12-03）：** 沙盒實測後補強斷線恢復。工作中途重啟導致基準快照遺失時，回報端會收到 RECOVERY_REQUIRED，必須用同一 turn ID、sequence 0 重送完整且已驗證的工作清單。沒有收到握手確認時，90 秒後的下一次回報可再次要求連線；未建立連線且沒有進行中的握手時，結束回報也會要求連線。任務內容仍不寫入磁碟。更新原本的專案並在空閒時重啟管理服務；必要時更新 MCP 工具定義。該 Relay 歷史版本當時的擴充套件為 v0.4.7。實際測試及限制見 [沙盒驗證紀錄](sandbox-recovery-verification.md)。

**驗收證據：** 12 月 2 日實際 Edge 新對話曾顯示 3/3 與 100%。12 月 3 日 v0.4.9 在重開機前成功保存已驗證配對；使用者回報重開機後，同一對話四次 MCP 回報均為 OK，沒有重新呼叫 connect。這支持該環境的自動配對及回報恢復，但本輪重開機後畫面呈現與全新對話仍未取得驗收證據。Native Session 仍是預覽功能；Windows 桌面面板不是官方原生側欄。 [完整 Windows 安裝與恢復驗證](windows-deployment-verification.md).

**瀏覽器安裝驗收：** 擴充套件 v0.4.10 將背景 worker 與依賴整合為內容雜湊命名的檔案；Relay 維持 v0.4.10-experimental。原版 v0.4.9 與候選版 v0.4.10 都在 Chromium 管理頁確實 Reload、再重新整理對話後通過真正安裝擴充套件的測試。此改動是防止沿用舊 worker 的保障，不是已證明先前使用者實機失敗的唯一根因。驗收使用實際設定頁操作、Native Messaging（Linux 測試主機）、正式 MCP HTTP Relay 與 widget，以及合成 ChatGPT 頁面。詳見 [瀏覽器安裝驗收證據](installed-browser-verification.md)。

**設定恢復（v0.4.11 起）：** 全域與 Native Session 已啟用但本機憑證缺少或失效時，可在保留既有讀取識別、原授權及本機權限的前提下自動驗證恢復；自動恢復不覆寫使用者設定。若舊版已停用全域設定，直接點 Balanced 或 Detailed 即可透過既有本機宿主啟用；已啟用的舊版配對可於進階設定切換 Native。個別停用與明確配對仍優先。面板將顯示實際配對失敗原因。本版 Relay 與產品版本一致。[驗證證據](native-settings-recovery-verification.md)。
