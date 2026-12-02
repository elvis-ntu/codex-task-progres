# Windows Task Progress Live 操作手冊

**[English](windows-live.en.md)** · **繁體中文**

Windows 啟動器會在你的 Windows 登入期間維持 Task Progress Live 本機 relay 和 OpenAI Secure MCP Tunnel Client 的運作。通知區圖示可管理此連線。Codex 的桌面浮動進度視窗與 CLI 狀態列各有自己的設定。

## 安裝與連線

1. 使用 Windows 10 或 11、Windows PowerShell 5.1，以及可從 `PATH` 使用的 Node.js 20.12 以上版本與 npm。將專案複製或解壓縮到固定資料夾，以平常登入的 Windows 帳戶安裝。工作排程器會以該帳戶的有限權限執行，筆電使用電池時也會運作。
2. 到 OpenAI Platform 取得與目標 ChatGPT 工作區關聯的 Secure MCP Tunnel ID，以及具備 Tunnels Read 和 Use 權限的受限 runtime API key。切換前，先停止手動執行且占用 8789 的 relay，以及使用同一個 tunnel ID 的舊 Tunnel Client。 [OpenAI Secure MCP Tunnel 設定](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels)
3. 雙擊 **Install-AutoStart.cmd**，輸入 tunnel ID，再於遮蔽的提示中貼上受限 runtime API key。安裝程式會執行 `npm ci`、註冊工作排程並啟動 watchdog。若電腦已有相容的 Tunnel Client 就沿用，否則下載固定版本的官方 x64 或 ARM64 套件並驗證 SHA-256。 [官方 Tunnel Client 版本](https://github.com/openai/tunnel-client/releases)
4. 到 Windows 通知區（含隱藏圖示）開啟 **Task Progress Live**，選 **Connection diagnostics** 檢查 relay、tunnel 就緒狀態與近期輪詢結果。Relay 預設監聽 `127.0.0.1:8789`，Tunnel Client 會將 MCP 請求轉送至 `http://127.0.0.1:8789/mcp`。Relay 和 tunnel 健康檢查都綁定在本機 loopback。
5. 在 ChatGPT 的 **Plugins → Add custom MCP server → Connection: Tunnel** 新增或開啟自訂 MCP 外掛，選擇同一個 tunnel，並套用工作區的驗證設定。在目標對話啟用外掛，對已配對的通道實際呼叫一次 `report_task_progress`，確認工具回傳 `OK`。 [連接自訂 MCP server](https://developers.openai.com/api/docs/guides/custom-mcp-server)

Secure MCP Tunnel 提供 ChatGPT 的 MCP 工具連線。選用的 Chrome／Edge 進度面板會另外讀取 `/progress-state`，請按照面板手冊設定可連到的 relay 來源。同一台電腦上的瀏覽器可直接使用 loopback。 [瀏覽器面板與配對](web-persistent-progress.md)

## 日常操作

| 通知區選單 | PowerShell 指令 | 行為 |
| --- | --- | --- |
| Start at sign-in | `./Start-Live.ps1 -AutoStart` 或 `./Start-Live.ps1 -NoAutoStart` | 切換下次登入時是否自啟。目前執行狀態會保留。 |
| Reconnect relay and tunnel | `./Start-Live.ps1 -Reconnect` | 停止並重新啟動受管理的程序。Relay 記憶體內的進度會清除。 |
| Connection diagnostics | `./Check-Connection.ps1` 或 `./Check-Connection.ps1 -AsJson` | 顯示 watchdog、relay、tunnel 就緒／輪詢和 ChatGPT session 狀態。 |
| Stop relay and tunnel | `./Stop-Live.ps1` | 停止目前的 relay 與 tunnel。通知區仍可操作。可以手動啟動，或等到下次登入時自啟（若已啟用）。 |
| Open logs | `Invoke-Item "$env:LOCALAPPDATA\CodexTaskProgressLive"` | 開啟含輪替式 `watchdog.log` 的資料夾。 |
| Exit tray | | 關閉圖示，watchdog 持續運作。可執行 `./Start-Live.ps1` 重新開啟圖示。 |

請在安裝所使用的專案目錄以 Windows PowerShell 5.1 執行。若指令碼執行原則要求，可依啟動器使用進程層級的設定，例如 `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Check-Connection.ps1`。受管理的裝置仍須遵循組織原則。

Watchdog 對退出或持續不健康的程序分別退避重啟，間隔最長 60 秒。Relay 通過健康檢查後才啟動 tunnel，控制平面的網路重試由 Tunnel Client 處理。以 `git pull --ff-only` 更新乾淨的 checkout 後，可重新安裝以更新依賴並重啟。指定執行檔或 relay 埠時，使用 `./Install-AutoStart.ps1 -TunnelClientPath 'C:\path\to\tunnel-client.exe' -RelayPort 8790`。若要輪替金鑰，可執行 `./Install-AutoStart.ps1 -RuntimeApiKey (Read-Host 'Restricted Tunnel runtime API key' -AsSecureString)`。

## 診斷與 Session terminated

- **Relay Healthy** 表示 watchdog 管理的 Node 程序已回應 `GET /healthz`。若不斷等待重啟，到日誌看程序結束代碼，並檢查 relay 埠是否已被占用。
- **Tunnel Ready** 表示 Tunnel Client 的 `/healthz` 及 `/readyz` 已通過。**Recent successful poll** 來自 `/health/control-plane` 的近期輪詢成功紀錄。若持續輪詢失敗或出現 HTTP 401/403，檢查對外 HTTPS 連線、tunnel 和工作區的關聯，以及受限 runtime key 權限。
- **ChatGPTSession Unverified** 表示需在目標 ChatGPT 對話實際呼叫工具才能驗證。看到 **Session terminated** 時，若 relay 或 tunnel 已中斷，先從通知區重連。接著在 ChatGPT 重新啟用或連接自訂 MCP 外掛，並再呼叫一次工具。若舊對話仍使用已終止的 session，請開新對話、啟用外掛，並依需要重新配對進度通道。中斷期間的工具呼叫可能需要重做。 [Secure MCP Tunnel 疑難排解](https://github.com/openai/tunnel-client/blob/main/docs/troubleshooting.md)

## 解除安裝

在 Windows PowerShell 5.1 執行 `./Uninstall-AutoStart.ps1`。它會停止並移除目前使用者的兩項排程，刪除本機設定、已儲存的憑證及暫存狀態，保留日誌、已下載的執行檔快取及專案目錄。OpenAI Platform 的 tunnel、runtime key 和 ChatGPT 外掛可在各自的設定介面管理。

金鑰以安裝帳戶的 Windows DPAPI 加密儲存，解密後僅透過 Tunnel Client 的程序環境傳入。工作排程設定、程序命令列及 watchdog 日誌都沒有明文金鑰。更換 Windows 帳戶或電腦時，需重新安裝並輸入金鑰。

## 驗收

- 執行 `npm test` 驗證 relay 等功能，執行 `powershell.exe -NoProfile -File .\windows\live\Live-Recovery.test.ps1` 驗證各程序的退避、寬限及恢復。既有的桌面浮動進度視窗測試為 `Panel-Placement.test.ps1`。
- 在真實 Windows 電腦上以標準帳戶安裝，登出再登入，確認各只有一個 watchdog、relay、Tunnel Client 和通知區圖示。關閉 **Start at sign-in**，確認下次登入不自啟，再測試手動啟動並重新開啟自啟。
- 在沒有重要對話工作時，分別終止受管理的 relay 和 Tunnel Client，從日誌及診斷確認各自重啟。切斷再恢復網路以確認輪詢恢復，並測試停止、重連與解除安裝。解除安裝後應移除兩項排程和 `config.json`，通知區圖示也應消失。
- 在目標 ChatGPT 工作區和對話中，登入後與重連後各實際呼叫一次 `report_task_progress`。若出現 session 錯誤，與本機及 tunnel 健康結果分別記錄。
