# 網頁版常駐任務進度（實驗性）

**[English](web-persistent-progress.en.md)** · **繁體中文**

**目標：** 官方 ChatGPT 網頁的同一視窗內、輸入框正上方，獨立於訊息串捲動。v0.3.2 在可辨識的 ChatGPT 輸入框上方保留待配對／待命狀態，遇到宿主重新繪製輸入框時重新掛載，並保留最後快照。右側欄草稿 PR #6 不符合最終目標，不採用。此版本為 Chrome/Edge MV3 擴充套件的 opt-in 實作，不是官方 ChatGPT Plugin 新增的原生掛載點。未在真實 ChatGPT 帳戶完成互動式驗收前不得稱為正式支援。官方 Windows Desktop App 不支援安裝這個瀏覽器擴充套件；其原生掛載仍待 [openai/codex #64925](https://github.com/openai/codex/issues/64925)。CLI 保留原生輸入框下方的 Footer。

## 架構

`report_task_progress` MCP → 受配對金鑰保護的最新快照（單一 Node 服務）→ 擴充套件背景程序輪詢 → 輸入框旁同一個 DOM 元件更新。

- 多步驟的新回合以 sequence=0、獨特 turnId、running 和初始清單（尚未知時可空白）開始。後續 sequence 遞增；patch=true 只傳變更的任務（依標題覆寫／追加，保留其餘），patch=false 或省略時替換完整清單。舊回合及舊序號不能覆寫新回合。伺服器自實際收到回報時計時。若可辨識到宿主停止按鈕，擴充套件也可在第一筆回報前顯示觀測到的工作時間，不推測工作百分比。
- 最後一次回報結束／中斷會停止時鐘並保留任務。每個配對金鑰隔離；新回合重置。未知計數不顯示百分比，只有全數完成才顯示 100%。
- 只尋找可見 `#prompt-textarea` 所屬的 form 和停止按鈕，不讀取對話歷史、不攔截網站網路請求、不讀取 Cookie、不注入網站的 JavaScript 執行環境。若宿主變更 DOM，必須重新實測選擇器。
- 面板插在 form 前方的正常版面流，不是 `position:fixed` 浮層、不開啟獨立進度視窗；能否持續隨輸入框定位取決於真實宿主的 composer dock。Chrome 工具列的設定小視窗只用於初次配對。

## 安裝與更新（Windows PowerShell）

1. 在專案根目錄執行 `npm run build:web-extension`。在 Edge 的 `edge://extensions` 或 Chrome 的 `chrome://extensions` 啟用開發人員模式，載入未封裝擴充套件，選取 `dist/web-extension`。不要在公司受管理的瀏覽器繞過管理政策。既有乾淨的 main 工作目錄可先執行 `git pull --ff-only`，重新建置、在擴充套件管理頁重新載入，並重新整理 ChatGPT。
2. 開啟已建立的 `https://chatgpt.com/c/<id>` 對話，點工具列 Task Progress 圖示。若只需要 Eco，選擇 Eco 後按「儲存模式／建立配對」，不必安裝 MCP 或啟動服務；先前已配對的對話請取消選用 MCP 工具，並使用產生的停止回報指令。
3. 若需要 Balanced 或 Detailed，執行 `npm ci`、`npm run live`。回報服務預設只監聽 `http://127.0.0.1:8789`。ChatGPT 雲端呼叫需透過自己管理且可由 ChatGPT 存取的 HTTPS 反向代理／安全通道，提供 `/mcp`；同一台電腦的擴充套件可直接讀取 `http://127.0.0.1:8789/progress-state`，不必公開此端點。兩者須指向同一 Node 程序。若既有 Secure MCP Tunnel 已成功連線，不需重建。正式部署須有服務層驗證及流量限制；不要直接公開無保護的開發服務。更新後應重啟服務。
4. 在 ChatGPT 連接該 HTTPS `/mcp` 自訂 MCP 服務（需帳戶權限，工具會寫入短期進度狀態），確認提供 `report_task_progress` 而非僅有 `show_task_progress`。如有上傳權限，可用 `python package-plugin.py --mcp-url <HTTPS>/mcp` 包裝連線外掛後安裝；這不是部署服務的指令。
5. 回到擴充套件，選 Balanced（配對預設）或 Detailed，輸入同一個服務的根網址（不含 `/mcp`；本機 Tunnel 配置填 `http://127.0.0.1:8789`），儲存模式／建立配對，允許指定服務連線，複製模式指令並貼到該對話一次。切換模式請重新儲存並貼上新指令。服務相同且原配對仍存在時可保留金鑰；從 Eco 回到需配對模式可能建立新金鑰。切換為 Eco 不會撤銷先前已分享的金鑰。
6. 測試一輪至少三個可驗證的小任務。觀察計時、捲動歷史時面板是否仍貼近輸入框、任務計數、完成後保留與新回合清除；切換對話確認隔離。測試 Chat 與 Work 應分開記錄。待配對面板會在可辨識的新對話輸入框顯示；配對回報目前只支援已建立的 regular conversation URL，不宣稱支援所有 Work 路由或 Codex Cloud。

## Token 使用模式

- Eco：在擴充套件選 Eco、儲存即可；不需 MCP 或服務網址。僅從可見停止控制項觀測計時，不顯示任務或百分比。停用已選用的 MCP 並貼上停止回報指令，才可避免額外模型回報；工具若仍載入，仍可能有定義成本。
- Balanced（配對預設）：初始清單、主要里程碑改變與結束才回報，後續使用增量更新。
- Detailed：已驗證子項計數或任務狀態有意義地變更時增量回報；將同時改變的任務合併。結束使用 patch=true、tasks=[] 即可保留未變更的任務。若需重排或移除任務，使用完整替換。

切換模式後貼上新模式指令一次。模式選擇不會強制模型遵循；Eco 的瀏覽器端保證不輪詢遠端服務，但已載入工具可能仍造成模型費用。Web 的原生計畫無公開事件來源，因此 Eco 不猜測任何任務。

## 隱私與已知限制

配對金鑰僅允許讀寫這個短期進度通道，不是 ChatGPT 帳戶憑證。金鑰由瀏覽器產生、保留於擴充套件本機儲存，並由使用者一次性貼入對話供工具回報。伺服器只保留其雜湊及最少量的狀態於記憶體，最多 128 通道，未收到回報滿 24 小時即失效，程序重啟也會清除狀態。請勿回報敏感任務名稱。設定中的取消配對只移除本機連線，不會撤銷已分享金鑰；用新金鑰重新配對後不再讀取舊通道。此為個人自架原型，不是多租戶正式服務。

目前沒有原生桌面 composer API；不要把瀏覽器擴充套件或預覽網頁的測試當作官方桌面驗收。實際網站 DOM、MCP 寫入許可及模型的自動回報都還需要真人驗收。服務連線失敗顯示最後回報及連線中斷，不宣稱資料仍是即時的。

## 驗證

執行 `npm test`、`npm run benchmark:progress`、`npm run build:web-extension`；已安裝 Playwright／Chromium 時，可另外執行 `node composer-progress.browser.mjs` 測試自建預覽。PR #2 的核心測試通過並不等於已完成真實瀏覽器／MCP 整合驗收。實機驗收要確認實際 ChatGPT 網頁捲動、不同視窗寬度、輸入框重建、對話切換、停止及新回合，不能只看預覽畫面。

### v0.3.2 掛載相容性修正（待真實帳戶驗收）

使用者的 Console 診斷確認唯一可見編輯器為沒有 ID 的 ProseMirror DIV（role=textbox），上層為多層 DIV；舊版固定 #prompt-textarea 查找回傳空值。新版辨識可見語意編輯器、排除對話框及已辨識的訊息編輯區，尋找包含控制項且可垂直堆疊的緊湊容器。不猜測混淆 Class 或固定父層索引。若找不到安全掛載點則不插入。擴充套件設定視窗的 Copy mounting diagnostics 僅複製結構及尺寸，不包含對話內容、網址、配對金鑰。Node 合成 DOM 回歸測試：舊版 0/3、新版 3/3；真實 DOM 的尺寸與控制項布局未取得，實際定位仍須驗收。
