# ChatGPT Web Chat｜常見問題與使用指南

[回產品首頁](../README.zh-TW.md) · [English](web-chat-faq.en.md) · [完整安裝步驟](web-persistent-progress.md)

**適用：** Windows + Chrome／Edge，Native Session 預覽版擴充套件 v0.4.8、Relay v0.4.9-experimental。舊版可參考 [v0.3.7 歷史手冊](https://github.com/elvis-ntu/codex-task-progres/blob/03f4a20457d2d2a5e74b67d963eccfeec94b5936/docs/web-persistent-progress.md)。

## 一次設定，日常使用

### Q：新對話一定要貼上設定文字或 Channel Key 嗎？

不用。Native Session 在本機一次性安裝及授權完成後，使用一般 ChatGPT 對話即可。當模型呼叫已載入的 Task Progress Live MCP，Relay 會建立工作階段；瀏覽器收到連線元件的配對請求後取得該對話的任務資料。你不需要把金鑰、指令或設定文字貼到對話裡。

首次安裝請依[完整安裝步驟](web-persistent-progress.md)設定 Windows Relay、Secure MCP Tunnel、自訂 MCP 與本機 Native Session。這個模式只支援本機 Balanced；Eco 僅計時，Detailed 仍屬舊回報模式。

### Q：是否每次都要用 @ 選取 Task Progress Live？

在 2026-12-02 的實際 Edge 新視窗、新對話測試中，使用者沒有貼配對文字或金鑰，就完成連線、三項任務及 100% 結束回報。這證明此環境曾成功自動配對。

但是否讓 MCP 工具可用、是否在本輪呼叫工具，由 ChatGPT 及工作區政策決定。若新的複雜工作只有計時，請確認 Task Progress Live 可用；必要時透過 @ 選取它。擴充套件不會替使用者選取 App、送出訊息或注入隱藏指令。不能保證每個新對話、每一輪或每個帳號都自動呼叫 MCP。

### Q：應該如何測試？

使用一般新對話，輸入「測試進度條」，或請 AI 完成有三個可驗證步驟的工作。觀察連線元件是否顯示 `Task Progress link v2: connected`，面板是否依序更新並在結束時顯示實際完成項目。簡單問答在 Balanced 模式通常不需回報任務，不應期待每個問題都有工作項。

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
| Working，只有活動條與計時 | 本輪正在進行，但尚未收到可顯示的 MCP 任務資料；不是已知百分比 |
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

### Q：為何開始新的工作，畫面還顯示上一輪 100%？

上一輪完整工作項曾殘留，這是生命週期問題，不是本輪已完成。v0.4.5 修正了宿主忙碌訊號漏失、終止報告收到時本機觀察未結束的一個已重現情境。新版應在偵測到新工作時清除舊任務；未回報的工作只顯示計時。如果仍重現，請保留前後兩輪的截圖及診斷結果，這是尚需實機驗收的行為。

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

預期 Relay 回應 `ok: True`、`version: 0.4.9-experimental`、`nativeSession: True`。Windows 排程啟動為非同步，請在啟動後重新檢查，不要因第一次連線失敗立即重裝。

### Q：重開機後系統匣顯示就緒，但 Connection diagnostics 顯示 False，該怎麼辦？

兩個介面可能在不同時間讀取服務狀態，實際不一致原因尚未確認。12 月 2 日後續重開機測試中，`Relay=True`、`AutoStart=True`，診斷視窗的 `TunnelHealth=False`、`TunnelReady=False`、MCP Session 尚未驗證，但系統匣選單顯示 Relay 與 Tunnel 就緒。新 ChatGPT 對話的 MCP 初始回報、增量更新與結束回報均成功，但網頁面板尚未確認；不能當成端對端驗收通過。

1. Windows 登入啟動穩定後，重新開啟 **Connection diagnostics**，核對 Relay、TunnelHealth、TunnelReady、AutoStart。
2. 如果 Tunnel 持續異常，先檢查 **Open log folder**；在沒有工作進行時使用 **Restart managed services**。不要終止不相關的程序，也不必先重輸金鑰。
3. 開新 ChatGPT 視窗、新對話，提出真正的多步驟工作。確認連線元件顯示 `connected`、**輸入框正上方**的工作項即時更新及結束畫面。如果 MCP 回傳 OK 但沒有面板，保留不含金鑰的 popup 診斷及輸入框截圖。Edge 右側面板不列入驗收。

### Q：Service Worker 顯示 Inactive 是故障嗎？

不一定。Manifest V3 背景服務會在閒置時休眠。平常先使用內建診斷；只有進一步排錯時，才需在 edge://extensions/ 或 chrome://extensions/ 開啟 Service Worker Console。ChatGPT 頁面的 Console 與 Service Worker Console 不同，前者無法直接使用擴充套件的 chrome.tabs API。

## 更新、安全與支援

### Q：如何更新？為什麼 Relay 和擴充套件的版本不同？

沿用原本安裝目錄，先保留本機修改。實驗分支已合併至 main，更新方式如下：

```powershell
git status --short
git fetch origin
git switch main
git pull --ff-only
npm run build:web-extension
```

分支應為 `main`。在擴充套件管理頁 Reload 原本的套件，確認 v0.4.8，再重新整理 ChatGPT。Relay 更新為 v0.4.9-experimental；兩個元件有不同版本號。不要移除套件、改載入路徑或重新輸入憑證。

要更新 Windows 常駐圖示與啟動器，請在沒有進行中工作時執行 `.\Install-AutoStart.cmd`，既有有效設定與憑證會沿用。重新啟動 Relay 仍會清除工作快照，但 v0.4.8 可恢復已驗證、尚未逾期的 Native Session 配對。不是每次更新擴充套件都要重啟服務。

### Q：這些圖示和狀態代表什麼？

藍色時鐘與進度條是 Task Progress 品牌圖示。v0.4.7 同時放大 Edge／Chrome 工具列及 Windows 系統匣的圖案，減少留白；圖示欄位的實際尺寸仍由作業系統及瀏覽器決定。瀏覽器圖示為透明圓角 PNG；Windows 系統匣使用同系列 ICO。綠點表示本機 Relay 與 Tunnel 就緒；琥珀點表示啟動、等待或連線異常。這個狀態點不是 AI 任務完成比例，也不代表 MCP 握手一定成功。

### Q：會增加 Token 或把我的金鑰送給開發者嗎？

計時、繪圖、輪詢不呼叫 AI；Balanced 的初始清單、主要里程碑與結束回報才有額外工具用量。實際 Token 取決於模型與任務，不應把 JSON 位元組估算當實際帳單。[回報用量測試](token-efficiency.md)。

本機安裝憑證由 Windows DPAPI 保護，透過授權的 Native Messaging 交給擴充套件；Tunnel Runtime API Key 由使用者自己管理。不要在對話、Issue 或公開日誌提供任何金鑰、票證或完整敏感工作內容。任務名稱等回報資料會經由你自己的 Relay；本機快照為暫存資料。

### Q：哪些情境還需要驗收？

新視窗的新對話已在一個實際 Edge 環境成功；後續重開機測試僅確認 MCP 回報成功，尚未確認瀏覽器面板；同一對話連續多輪、並行兩個對話的隔離、停止／中斷、無 MCP 回報的圖片生成、服務重啟、Chrome 及不同帳號仍需實機驗收。Native Session 是預覽功能，不是 OpenAI 官方保證的跨宿主配對 API。

回報問題請附上：擴充套件與 Relay 版本、是否新對話或後續輪次、連線元件狀態、面板截圖及不含金鑰的診斷結果。請將敏感任務名稱遮蔽。[GitHub Issues](https://github.com/elvis-ntu/codex-task-progres/issues)。

### Q：如何確認重開機恢復機制？

**Relay v0.4.8-experimental（2026-12-03）：** 修正服務重啟遺失 Native Session 配對的可重現缺陷。既有 Windows 管理式安裝沿用原本安裝金鑰，在 `%LOCALAPPDATA%\CodexTaskProgressLive\native-bindings.v1` 加密並驗證配對摘要。更新原本的專案目錄後，在沒有工作進行時從系統匣重啟管理服務。第一次成功的 Native Session 握手會建立恢復檔；之後可恢復尚未逾期且相符的配對。新的 Session 或宿主變更 Session ID 時須經新的授權握手，不覆蓋有效活動配對或不同帳號。工作項、提示詞、原始識別資訊及一次性票券皆不寫入磁碟。瀏覽器擴充套件仍為 v0.4.7。聚焦 Node 與本機 HTTP 測試已通過；Windows／Edge 實際重開機驗收仍待完成。

執行 `Invoke-RestMethod http://127.0.0.1:8789/health -TimeoutSec 3 | Format-List`。`nativeRecovery: empty` 表示尚無恢復檔；`ready` 表示已成功載入或寫入檔案，不代表特定對話已配對；`read-error` 或 `write-error` 表示本機恢復失敗；`memory-only` 表示未設定持久化路徑。先讓真正的多步驟任務成功回報，再於空閒時重啟管理服務，測試同一對話、新對話，最後實際重新開機。勿分享恢復檔或任何憑證。ChatGPT 工具可用性、iframe 握手與並行對話仍需實機驗收。


**Relay v0.4.9-experimental（2026-12-03）：** 沙盒實測後補強斷線恢復。工作中途重啟導致基準快照遺失時，回報端會收到 RECOVERY_REQUIRED，必須用同一 turn ID、sequence 0 重送完整且已驗證的工作清單。沒有收到握手確認時，90 秒後的下一次回報可再次要求連線；未建立連線且沒有進行中的握手時，結束回報也會要求連線。任務內容仍不寫入磁碟。更新原本的專案並在空閒時重啟管理服務；必要時更新 MCP 工具定義。瀏覽器擴充套件維持 v0.4.7。實際測試及限制見 [沙盒驗證紀錄](docs/sandbox-recovery-verification.md)。


### 安全更新已安裝的 Windows Git 版本

先在原本安裝的目錄執行 `git status --short`，妥善保留本機修改。在空閒時使用 `git pull --ff-only`，成功後執行 `.\Update-Live.ps1`；腳本檢查三個路徑、分支、工作樹、測試及實際 Relay 版本，任一失敗就停止。**例行更新不必重新註冊排程或輸入金鑰。** 完成後 Reload 同一個已安裝擴充套件（v0.4.8）、重新整理 ChatGPT。執行 `.\Check-Connection.ps1` 確認 `CheckoutMatchesConfiguration`、`ScheduleMatchesConfiguration`、`RelayVersionMatches` 都為 True。若是刻意搬移安裝目錄，才從新目錄執行 `.\Install-AutoStart.ps1`；遇到 0x80070005 時需同一 Windows 帳號的授權管理員權限，若管理政策禁止則聯絡管理員，不刪除排程或重設憑證。


**2026-12-03｜Windows 安裝與連線恢復：** Relay 維持已測試的 v0.4.9-experimental；擴充套件 v0.4.8 新增 Relay 版本及恢復診斷。實機原本執行另一份舊專案（v0.4.2），搬移時 Windows 排程回報 HRESULT 0x80070005，舊安裝器卻仍印出成功訊息。使用同一帳號以管理員權限修正既有排程後，確認路徑正確。重開機前健康端點為 v0.4.9，實際握手後 recovery 由 empty 變 ready；使用者回報已重開機後，同一對話連續四次 MCP 回報（sequence 0–3）均為 OK，沒有呼叫 connect。這是同一對話回報與配對恢復的實機證據，不等同於畫面或每個新對話皆已驗收。詳見 [Windows 安裝與恢復驗證](windows-deployment-verification.md)。
