# 網頁版常駐任務進度（實驗性）

**目標：** 官方 ChatGPT 網頁的同一視窗內、輸入框正上方，獨立於訊息串捲動。此版本為 Chrome/Edge MV3 擴充套件的 opt-in 實作，不是官方 ChatGPT Plugin 新增的原生掛載點。未在真實 ChatGPT 帳戶完成互動式驗收前不得稱為正式支援。官方 Windows Desktop App 不支援安裝這個瀏覽器擴充套件；其原生掛載仍待 [openai/codex #64925](https://github.com/openai/codex/issues/64925)。CLI 保留原生輸入框下方的 Footer。

## 架構

`report_task_progress` MCP → 受配對金鑰保護的最新快照（單一 Node 服務）→ 擴充套件背景程序輪詢 → 輸入框旁同一個 DOM 元件更新。

- 多步驟的新回合以 sequence=0、獨特 turnId、running 和初始清單（尚未知時可空白）開始。後續 sequence 遞增；patch=true 只傳變更的任務（依標題覆寫／追加，保留其餘），patch=false 或省略時替換完整清單。舊回合及舊序號不能覆寫新回合。伺服器自實際收到回報時計時。若可辨識到宿主停止按鈕，擴充套件也可在第一筆回報前顯示觀測到的工作時間，不推測工作百分比。
- 最後一次回報結束／中斷會停止時鐘並保留任務。每個配對金鑰隔離；新回合重置。未知計數不顯示百分比，只有全數完成才顯示 100%。
- 只尋找可見 `#prompt-textarea` 所屬的 form 和停止按鈕，不讀取對話歷史、不攔截網站網路請求、不讀取 Cookie、不注入網站的 JavaScript 執行環境。若宿主變更 DOM，必須重新實測選擇器。
- 面板插在 form 前方的正常版面流，不是 `position:fixed` 浮層、不開啟獨立進度視窗；能否持續隨輸入框定位取決於真實宿主的 composer dock。Chrome 工具列的設定小視窗只用於初次配對。

## 安裝（Windows PowerShell）

1. 在此分支 repo 執行 `npm ci`，接著 `node live-server.mjs`。服務預設為本機 `http://127.0.0.1:8789`。需要 ChatGPT 雲端呼叫時，請透過自己管理且可由 ChatGPT 存取的 HTTPS 反向代理／安全通道，同時暴露 `/mcp` 與 `/progress-state`，兩者必須連至同一個 Node 程序。不要直接公開不受保護的開發服務；正式部署須加上服務層驗證及流量限制。
2. 在 ChatGPT 連接 HTTPS `/mcp` 自訂 MCP server（需要帳戶權限；此工具寫入短期狀態）。確認有 `report_task_progress`。現有只提供 `show_task_progress` 的外掛無法提供即時資料。可使用 repo 的 `package-plugin.py --mcp-url <HTTPS>/mcp` 另行包裝連線外掛，並啟用正確的工具。
3. 執行 `node web-extension/build.mjs`，在 Edge 的 `edge://extensions` 或 Chrome 的 `chrome://extensions` 啟用開發人員模式，選擇載入未封裝擴充套件，選取 `dist/web-extension`。使用者自己授權連接指定服務。不要在公司受管理瀏覽器繞過管理政策。
4. 開啟已建立的 `https://chatgpt.com/c/<id>` 對話。按工具列 Task Progress 圖示，輸入同一個服務根網址（不含 `/mcp`），建立配對，複製配對指令並貼入該對話一次。選用具 `report_task_progress` 工具的 Plugin。之後依設定模式由模型按照指令回報；簡單問答不額外回報。宿主沒有保證每一輪自動呼叫外掛的 API。若模型不回報，面板不會捏造進度。
5. 測試：要求一輪至少三個可驗證的小任務；開始時看到計時，過程中捲到舊訊息確認面板仍貼近輸入框，完成後看到最終快照，再送新要求確認清除舊任務。切換對話確認隔離。測試 Chat 與 Work 時請分開記錄；目前只接受 regular conversation URL，不宣稱所有 Work 路由或 Codex Cloud 介面受支援。

## Token 使用模式

- Eco：在擴充套件選 Eco、儲存即可；不需 MCP 或服務網址。僅從可見停止控制項觀測計時，不顯示任務或百分比。停用已選用的 MCP 並貼上停止回報指令，才可避免額外模型回報；工具若仍載入，仍可能有定義成本。
- Balanced（配對預設）：初始清單、主要里程碑改變與結束才回報，後續使用增量更新。
- Detailed：已驗證子項計數或任務狀態有意義地變更時增量回報；將同時改變的任務合併。結束使用 patch=true、tasks=[] 即可保留未變更的任務。若需重排或移除任務，使用完整替換。

切換模式後貼上新模式指令一次。模式選擇不會強制模型遵循；Eco 的瀏覽器端保證不輪詢遠端服務，但已載入工具可能仍造成模型費用。Web 的原生計畫無公開事件來源，因此 Eco 不猜測任何任務。

## 隱私與已知限制

配對金鑰僅允許讀寫這個短期進度通道，不是 ChatGPT 帳戶憑證。金鑰由瀏覽器產生、保留於擴充套件本機儲存，並由使用者一次性貼入對話供工具回報。伺服器只保留其雜湊及最少量的狀態於記憶體，最多 128 通道，未收到回報滿 24 小時即失效，程序重啟也會清除狀態。請勿回報敏感任務名稱。設定中的取消配對只移除本機連線，不會撤銷已分享金鑰；用新金鑰重新配對後不再讀取舊通道。此為個人自架原型，不是多租戶正式服務。

目前沒有原生桌面 composer API；不要把瀏覽器擴充套件或預覽網頁的測試當作官方桌面驗收。實際網站 DOM、MCP 寫入許可及模型的自動回報都還需要真人驗收。服務連線失敗顯示最後回報及連線中斷，不宣稱資料仍是即時的。

## 驗證

`node --test live-state.test.mjs web-extension/thread.test.mjs`；`node web-extension/build.mjs`。另執行既有 `node --test progress.test.mjs composer-preview.test.mjs` 與預覽 Chromium 驗證。實機驗收要確認實際 ChatGPT 網頁捲動、不同視窗寬度、輸入框重建、對話切換、停止及新回合，不能只看預覽畫面。
