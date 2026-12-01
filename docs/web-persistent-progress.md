# 網頁版常駐右側進度欄（實驗性）

**[English](web-persistent-progress.en.md)** · **繁體中文**

v0.3.0 使用 Chrome／Edge 官方 Side Panel API，在同一個瀏覽器視窗的側欄顯示進度。不是對話內卡片、不是浮動視窗、也不是 ChatGPT 原生掛載點。舊版 v0.2.0 的輸入框前方 DOM 掛載不再使用。仍須在真實帳戶實機驗收。

## 安裝

1. 保留既有的 Task Progress Live MCP 連線與本機 `npm run live`。若已使用 Secure MCP Tunnel，保留其 Client；**不需重新建立 Tunnel、金鑰或 MCP 外掛**。
2. 更新乾淨的 checkout，執行 `npm run build:web-extension`。Chrome 開啟 `chrome://extensions`，Edge 開啟 `edge://extensions`，啟用開發人員模式並載入未封裝的 `dist/web-extension`。既有安裝則重新載入。不要繞過公司瀏覽器管理政策。重新整理 ChatGPT。
3. 在已建立的 `https://chatgpt.com/c/<id>` 對話中點工具列 Task Progress 圖示。瀏覽器會開啟原生側欄；如位置設定在左側，依瀏覽器設定切換到右側。
4. 選 Balanced，進度服務根網址填 `http://127.0.0.1:8789`（同一台電腦、既有 Tunnel 指向同一 Node 程序）。儲存並允許本機連線。使用 HTTPS 自架服務時可輸入其根網址，不含 /mcp。
5. 複製配對指令，貼入該對話一次，並選用 Task Progress Live 的 `report_task_progress`。只透過工具回報，不要在聊天訊息繪製進度卡。配對金鑰不是 OpenAI API Key，不必重新輸入 API Key。

## 架構與限制

ChatGPT → 既有安全 MCP 通道 → `report_task_progress` → 短期配對快照 → 瀏覽器側欄每秒讀取 `/progress-state`。本機側欄直接讀取同一個 loopback 服務，無需把 HTTP 服務公開。Eco 不需 MCP 或遠端讀取。正式遠端部署需服務層驗證與流量限制，不可公開無保護開發服務。

Balanced 初始清單／主要里程碑／結束才回報；Detailed 可驗證子項變化時增量回報。以新 turnId、sequence=0、running 開始；後續 sequence 遞增，patch=true 增量；結束 ended/interrupted 與空 patch 保留清單。未知進度不猜測。最後回報保留，切換對話立即清除舊畫面，未連線標示中斷；配對儲存在擴充套件本機且依對話隔離。切換模式需重新儲存與貼指令；不會強制模型自動使用工具。

側欄只觀測可見停止控制項以計時，不讀取聊天文字、Cookie 或網路請求。不提供 Web Chat 沒有可靠來源的 Context 或額度；本機 Codex 預覽數值不可代用。配對金鑰僅授權短期進度通道，伺服器記憶體雜湊隔離、24 小時失效（或程序重啟）。取消本機配對不撤銷已分享的金鑰。不要回報敏感任務名稱。

## 驗收

`npm test`、`npm run build:web-extension`。自建預覽、工具成功或程式測試都不等於實機驗收。必須看到右側獨立欄位，捲動歷史不消失、至少三個真正完成的里程碑、完成後保留、下一輪不沿用舊進度、切換對話不混資料。另驗證 Edge／Chrome、窄窗、重新整理、斷線及 Eco。只支援既有 regular Chat URL，未宣稱所有 Work 路由或官方桌面 App 支援。
