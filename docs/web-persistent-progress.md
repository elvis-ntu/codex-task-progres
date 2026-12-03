# 在 ChatGPT 網頁安裝 Task Progress

[回首頁](../README.zh-TW.md) · [English](web-persistent-progress.en.md) · [常見問題](web-chat-faq.zh-TW.md)

**main 統一安裝來源，Native Session 預覽功能：** 擴充套件 v0.4.11、Relay v0.4.10-experimental。Windows／Chrome、Edge。新對話不需貼配對文字，但仍取決於 ChatGPT 是否載入並呼叫 MCP。舊版 Eco／Detailed 與可見配對設定請參考 [v0.3.7 歷史手冊](https://github.com/elvis-ntu/codex-task-progres/blob/03f4a20457d2d2a5e74b67d963eccfeec94b5936/docs/web-persistent-progress.md)。

## 1. 準備與安裝

需要 Node.js 20.12+、Git、Windows PowerShell 5.1、可安裝未封裝擴充套件的 Chrome／Edge，以及允許自訂 MCP 寫入工具的 ChatGPT 工作區。先依 [OpenAI Secure MCP Tunnel 指引](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) 準備自己的 Tunnel ID、Runtime API Key 及官方 [Tunnel Client](https://github.com/openai/tunnel-client/releases/latest)。不要將金鑰提供給作者或貼到對話。

新使用者下載 main 分支：

```powershell
git clone --branch main https://github.com/elvis-ntu/codex-task-progres.git task-progress-live
cd task-progress-live
npm run build:web-extension
```

已安裝舊版或預覽版請沿用原資料夾，不必重新 clone。到 `edge://extensions/` 或 `chrome://extensions/`，啟用開發人員模式，載入 `dist/web-extension`，固定 Task Progress 圖示並重新整理 ChatGPT。

## 2. 啟動 Windows Relay 與 Tunnel

先停止自行啟動的舊 Task Progress 服務（不要終止不相關的 Node 程序）。在原專案目錄：

```powershell
.\Install-AutoStart.cmd
.\Check-Connection.ps1
```

安裝器會補齊相依套件，使用你自己的 Tunnel 設定，在 Windows 登入後自動執行 Relay 與官方 Tunnel Client。預期 Relay、TunnelHealth、TunnelReady、AutoStart 為 True；本機成功不代表 MCP 已連線。

## 3. 一次性啟用 Native Session

在 Edge／Chrome 擴充套件管理頁複製 Task Progress 的 32 字元擴充套件 ID（不是金鑰）。在專案目錄執行：

```powershell
.\Enable-NativeSession.cmd
Invoke-RestMethod http://127.0.0.1:8789/health -TimeoutSec 3 | Format-List
```

依指示輸入擴充套件 ID。確認 `nativeSession: True`。若服務剛啟動，稍後再查健康狀態；不用重裝。接著開啟 ChatGPT 的 Task Progress 工具列 popup，按「連接本機 Native Session（首次啟用）」並允許 Native Messaging 及本機 Relay 權限。

成功後全域自動配對開啟、所選的 Balanced 或 Detailed 模式、本機 URL `http://127.0.0.1:8789`、Native Session 啟用，舊版兩項文字附加選項關閉。若某個舊對話有個別設定，可按「此對話改用全域設定」。不需要複製憑證。

**切換回報模式：** 在擴充套件 v0.4.11 選擇 Balanced 或 Detailed、保留 Native Session 勾選，再按「儲存全域設定」。兩者共用原生安全配對，不用修改對話文字。Detailed 需要 Relay v0.4.10-experimental 或更新版，會在有效的工作狀態或已驗證子項計數變動時增量回報。Eco 僅顯示本機計時，保留既有授權；ChatGPT 是否呼叫 MCP 仍由宿主決定。若曾用舊版儲存 Detailed 而遺失 Native Session 選項，選擇所需模式、勾選 Native Session 並按「儲存全域設定」，可透過已註冊的本機宿主驗證並恢復缺少的憑證，不需要輸入金鑰。舊版個別對話設定優先；如有需要，按「此對話改用全域設定」。 [回報模式驗證](native-mode-verification.md).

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

更新腳本會檢查排程路徑、分支、工作樹、Git 更新、相依套件、恢復與診斷測試、擴充套件建置，以及實際執行的 Relay 版本。任何失敗即停止，不會自行 stash 本機修改或重新註冊排程。**例行更新不用重新輸入金鑰或移除擴充套件。** 完成後 Reload 同一個原本安裝的擴充套件（v0.4.11），重新整理 ChatGPT，執行 .\Check-Connection.ps1。CheckoutMatchesConfiguration、ScheduleMatchesConfiguration、RelayVersionMatches 應為 True。目前 Relay 為 v0.4.10-experimental，兩個元件版本獨立。

只有刻意搬移安裝目錄時，才在新目錄、無工作進行時執行 .\Install-AutoStart.ps1；原本有效的憑證與恢復檔會沿用。若 Windows 排程回報 0x80070005，需同一帳號的授權管理員權限；若管理政策不允許，請聯絡管理員，不刪除排程或繞過權限。

| Windows 服務操作 | 指令 |
| --- | --- |
| 例行 Git 更新 | `.\Update-Live.ps1` |
| 啟動 | `.\Start-Live.ps1` |
| 停止 | `.\Stop-Live.ps1` |
| 診斷 | `.\Check-Connection.ps1` |
| 更新啟動器／圖示 | `.\Install-AutoStart.cmd` |
| 移除登入自啟 | `.\Uninstall-AutoStart.ps1` |

## 6. 驗收與問題排除

2026-12-02：實際新視窗、新對話已成功自動配對並顯示 3/3、100% 與個別時間。[實機截圖](product/web-native-20261202.zh-TW.webp)。後續重開機測試僅確認 MCP 回報成功，尚未確認網頁顯示，系統匣與診斷視窗 Tunnel 狀態亦不一致。請重新診斷並參考 [重開機排除 Q&A](web-chat-faq.zh-TW.md)；重開機、多輪及並行隔離等仍需端對端驗收。先看 [Web Chat Q&A](web-chat-faq.zh-TW.md)，不必為每個故障重新安裝。

[技術設計與限制](native-session-pairing.md) · [舊版手冊](https://github.com/elvis-ntu/codex-task-progres/blob/03f4a20457d2d2a5e74b67d963eccfeec94b5936/docs/web-persistent-progress.md) · [問題回報](https://github.com/elvis-ntu/codex-task-progres/issues)

**Relay v0.4.8-experimental（2026-12-03）：** 修正服務重啟遺失 Native Session 配對的可重現缺陷。既有 Windows 管理式安裝沿用原本安裝金鑰，在 `%LOCALAPPDATA%\CodexTaskProgressLive\native-bindings.v1` 加密並驗證配對摘要。更新原本的專案目錄後，在沒有工作進行時從系統匣重啟管理服務。第一次成功的 Native Session 握手會建立恢復檔；之後可恢復尚未逾期且相符的配對。新的 Session 或宿主變更 Session ID 時須經新的授權握手，不覆蓋有效活動配對或不同帳號。工作項、提示詞、原始識別資訊及一次性票券皆不寫入磁碟。該 Relay 歷史版本當時的擴充套件為 v0.4.7。聚焦 Node 與本機 HTTP 測試已通過；Windows／Edge 實際重開機驗收仍待完成。


**Relay v0.4.9-experimental（2026-12-03）：** 沙盒實測後補強斷線恢復。工作中途重啟導致基準快照遺失時，回報端會收到 RECOVERY_REQUIRED，必須用同一 turn ID、sequence 0 重送完整且已驗證的工作清單。沒有收到握手確認時，90 秒後的下一次回報可再次要求連線；未建立連線且沒有進行中的握手時，結束回報也會要求連線。任務內容仍不寫入磁碟。更新原本的專案並在空閒時重啟管理服務；必要時更新 MCP 工具定義。該 Relay 歷史版本當時的擴充套件為 v0.4.7。實際測試及限制見 [沙盒驗證紀錄](sandbox-recovery-verification.md)。

**驗收證據：** 12 月 2 日實際 Edge 新對話曾顯示 3/3 與 100%。12 月 3 日 v0.4.9 在重開機前成功保存已驗證配對；使用者回報重開機後，同一對話四次 MCP 回報均為 OK，沒有重新呼叫 connect。這支持該環境的自動配對及回報恢復，但本輪重開機後畫面呈現與全新對話仍未取得驗收證據。Native Session 仍是預覽功能；Windows 桌面面板不是官方原生側欄。 [完整 Windows 安裝與恢復驗證](windows-deployment-verification.md).

**瀏覽器安裝驗收：** 擴充套件 v0.4.10 將背景 worker 與依賴整合為內容雜湊命名的檔案；Relay 維持 v0.4.10-experimental。原版 v0.4.9 與候選版 v0.4.10 都在 Chromium 管理頁確實 Reload、再重新整理對話後通過真正安裝擴充套件的測試。此改動是防止沿用舊 worker 的保障，不是已證明先前使用者實機失敗的唯一根因。驗收使用實際設定頁操作、Native Messaging（Linux 測試主機）、正式 MCP HTTP Relay 與 widget，以及合成 ChatGPT 頁面。詳見 [瀏覽器安裝驗收證據](installed-browser-verification.md)。

**v0.4.11 設定恢復：** 全域與 Native Session 已啟用但本機憑證缺少或失效時，可在保留既有讀取識別、原授權及本機權限的前提下自動驗證恢復；自動恢復不覆寫使用者設定。若舊版已移除 Native 選項，重新勾選並按儲存即可使用既有本機宿主恢復。個別停用與明確配對仍優先。面板將顯示實際配對失敗原因。Relay 維持 v0.4.10-experimental。[驗證證據](native-settings-recovery-verification.md)。
