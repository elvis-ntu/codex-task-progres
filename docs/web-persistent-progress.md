# 在 ChatGPT 網頁安裝 Task Progress

[← 產品首頁](../README.zh-TW.md) · [English](web-persistent-progress.en.md) · 繁體中文

把即時進度放在 ChatGPT 輸入框正上方。AI 執行研究、程式開發或長篇文件時，不用捲動對話找進度，也不必反覆詢問做到哪裡。

**版本：** 瀏覽器擴充套件 v0.3.5 預覽版。**下載分支：** `main`。這是未封裝的 Chrome／Edge 擴充套件，並非 ChatGPT 官方功能或 Chrome 線上應用程式商店的套件。

## 1. 選擇你的使用方式

| 模式 | 可以看到什麼 | 安裝需求 |
| --- | --- | --- |
| Eco 極省 | 本機觀測計時，不顯示虛構的任務數與百分比 | Chrome／Edge、擴充套件 |
| Balanced 平衡（推薦） | 任務清單、里程碑、對齊的進度條、計時及最終結果 | 擴充套件、即時回報服務、具寫入權限的 ChatGPT MCP |
| Detailed 詳細 | 同上，並更頻繁回報已驗證的細項計數 | 同 Balanced |

Windows 可另外安裝登入自動啟動及服務監控，讓 Relay 和 Secure MCP Tunnel 自動運作。其他作業系統可手動執行服務或自行部署。繪製進度條不需額外呼叫 AI API；Tunnel Runtime API Key 是另一種連線憑證。

## 2. 安裝瀏覽器擴充套件

準備 Git、[Node.js](https://nodejs.org/) 20.12 以上，將專案放在不會任意移動或刪除的固定目錄。

```powershell
git clone --branch main https://github.com/elvis-ntu/codex-task-progres.git task-progress-live
cd task-progress-live
npm run build:web-extension
```

也可以[下載 v0.3.5 預覽版原始碼 ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip)，解壓縮後在該目錄開啟終端機，執行建置指令。

1. 在瀏覽器網址列輸入 `edge://extensions` 或 `chrome://extensions`。
2. 啟用開發人員模式（須符合瀏覽器及公司管理政策）。
3. 點選「載入未封裝的擴充功能」，選取剛產生的 `dist/web-extension` 資料夾，不是專案根目錄。
4. 將 Task Progress 固定在瀏覽器工具列，重新整理 ChatGPT。

**只想使用 Eco？** 開啟擴充套件，選 Eco、勾選全域自動配對並儲存即可。不需要 Relay、Tunnel 或 MCP。若原本有使用回報工具，請停止舊回報指令並取消選用該工具。可跳過第 3～5 節。

## 3. 建立即時回報連線（Balanced／Detailed）

瀏覽器從 `http://127.0.0.1:8789` 取得資料；ChatGPT 雲端透過 MCP（Model Context Protocol）將任務進度寫入同一個 Relay（回報中繼服務）。ChatGPT 無法直接連到你的電腦 localhost，因此需要安全通道或受保護的 HTTPS 服務。

### 方式 A — Windows 登入自動啟動（推薦）

**首次使用前：** 確認帳號／工作區允許自訂 MCP 寫入工具。OpenAI Platform 的 Tunnel 權限與 ChatGPT 工作區權限是兩回事。按照 [OpenAI 官方 Secure MCP Tunnel 指南](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels)，在正確的 Platform 組織建立或選擇通道，取得 `tunnel_id` 與具通道使用權限的 Runtime API Key，從 [官方 Tunnel Client 下載頁](https://github.com/openai/tunnel-client/releases/latest) 取得 Windows 的 `tunnel-client.exe`。若 Platform 介面有變動，請以官方步驟為準。初次 Windows 連線曾以 v0.0.21 測試；換版本須確認相容性。

先在原本的終端機停止手動執行的 Relay 與 Tunnel Client，避免占用相同連接埠。不要任意終止其他 Node.js 程序。

```powershell
# 在固定的 task-progress-live 專案目錄執行
.\Install-AutoStart.cmd
```

安裝工具會補齊缺少的 Node 套件，找不到 Tunnel Client 時要求執行檔路徑，接著輸入原有的 Tunnel ID 與 Runtime API Key（金鑰輸入不顯示明文）。金鑰使用 Windows DPAPI 加密，不寫入 Git，也不要貼到 ChatGPT。安裝程式會設定目前 Windows 使用者登入自啟、啟動 Relay 和 Tunnel，並提供右下角系統匣管理選單。

```powershell
.\Check-Connection.ps1
```

正常時應看到 `Relay: True`、`TunnelHealth: True`、`TunnelReady: True`、`AutoStart: True`。剛啟動可能需要幾秒。`McpSession: Not verified; test in ChatGPT` 並不是錯誤，這個指令無法證明雲端工作階段有效。

**靜默啟動與連線狀態**

<table>
<tr><th>背景啟動</th><th>專屬系統匣圖示</th></tr>
<tr>
<td align="center" valign="middle"><a href="product/silent-startup.webp"><img src="product/silent-startup.webp" alt="Windows 桌面示意：僅顯示 Task Progress 系統匣圖示" width="295"></a></td>
<td align="center" valign="middle"><a href="product/tray-states.zh-TW.webp"><img src="product/tray-states.zh-TW.webp" alt="綠點：正常連線，Relay 與 Tunnel 就緒；琥珀點：等待連線，啟動中或連線異常" width="444"></a></td>
</tr>
</table>

登入排程採用 GUI 啟動器，設計目標是不跳出主控台視窗。專屬系統匣圖示以綠點表示 Relay 與 Tunnel 就緒，琥珀點表示啟動中、等待或連線異常。按右鍵可使用連線診斷與服務管理。上圖為設計示意，並非 Windows 實機重開機的驗收截圖；狀態點不代表 AI 任務完成比例，也不代表 ChatGPT MCP 工作階段已成功連線。

### 方式 B — 手動啟動或自行部署

在同一個 main 分支的專案目錄執行：

```bash
npm ci
npm run live
```

預設監聽 `127.0.0.1:8789`。保留程序執行，使用具權限的 Secure MCP Tunnel 連到 `http://127.0.0.1:8789/mcp`，或自行提供具驗證和請求限制的 HTTPS 部署。各作業系統的 Tunnel 設定請參考[官方指南](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels)。不要將未受保護的開發用 Relay 直接公開至網際網路。若瀏覽器使用遠端 Relay，也須能存取同一個程序的 `/progress-state`。Windows 自啟管理工具不適用於 macOS／Linux。

## 4. 在 ChatGPT 加入 Task Progress Live

請在 ChatGPT 網頁操作。[OpenAI 官方自訂 MCP 說明](https://help.openai.com/zh-hant/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)指出，完整自訂 MCP 寫入能力適用於符合權限的 Business 與 Enterprise/Edu 工作區，須遵循帳號與管理政策。僅能讀取的 MCP 不足以回報進度。

1. 開啟「外掛程式（Plugins）」，選擇「+」及「新增自訂 MCP 伺服器」，或使用工作區提供的自訂應用程式設定。
2. 名稱填寫 **Task Progress Live**。方式 A 選擇 Tunnel 並指定已建立的通道；方式 B 填寫受保護的 HTTPS `/mcp` 網址。依部署需求設定驗證。
3. 檢查連線及風險提示，建立並安裝外掛程式；必要時請工作區管理員核准。
4. 確認工具清單中有 `report_task_progress`。若只有 `show_task_progress`，表示你連的是獨立的快照卡片服務，而非即時 Relay。
5. 回到對話，使用 `@` 選取 Task Progress Live，送出需要進度回報的工作。若有動作確認請依提示操作。工具是否可選用與核准，由 ChatGPT 控制，擴充套件無法替你啟用。

管理權限、舊版選單及更新工具清單方式請參考[官方連線說明](https://help.openai.com/zh-hant/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)。

## 5. 全域配對，開始使用

開啟瀏覽器工具列的 Task Progress：

1. 勾選「自動配對所有未個別設定的對話」。
2. 選擇 Balanced（或 Detailed）；本機服務根網址填 `http://127.0.0.1:8789`，不要加 `/mcp`。
3. 可勾選自動準備回報指令，再按「儲存全域設定」並授權服務連線。
4. 開啟已有對話 ID 的一般 ChatGPT 對話。原本已有個別配對時，可沿用舊設定，或按「此對話改用全域設定」；更換配對可能需要新指令。
5. 確認輸入框準備好的回報指令後送出一次，並確保 MCP 工具可用。若未自動填入，使用面板的「準備回報指令」或設定內的複製按鈕。

瀏覽器會保留全域設定，為各對話自動產生獨立通道。正常重新開機不必重建配對。
**試試看：** 請 ChatGPT 檢查一個小型專案、列出三個可以驗證的步驟，再逐一完成。觀察輸入框上方的初始清單、中途更新與最終結果。

### 新對話免手動貼上與自動停止（v0.3.7）

啟用全域自動配對，勾選「自動準備首次回報設定」及「直接輸入需求，自動附加設定」，儲存一次。之後一般新對話可先於本機準備獨立通道，等到有實際純文字需求時，依輸入、貼上或輸入法完成事件自動附加可見回報設定；不需另送設定訊息。既有授權不會被擅自變更，擴充套件不會代送、攔截送出或替你選取宿主工具。若 MCP 不可用或準備不及，仍以本機計時備援。暫時對話與不支援路徑不適用。

**結束保護：** 宿主停止控制項持續消失達 2.5 秒後，若 Relay 仍回報執行中，面板會鎖定最後確認的快照並顯示已中斷，停止計時及動畫；不會將未完成任務改成完成。遲到的正式結束回報仍可被接受。此判斷依宿主 DOM，真實 Edge／Chrome 第一輪與停止行為仍需實機驗收。

**限制：** 本版免除手動複製貼上，不代表回報設定文字已從對話消失，亦無法保證 ChatGPT 在每個新對話自動載入 MCP。

## 6. 每天使用

| 畫面 | 代表什麼 |
| --- | --- |
| 綠色進度條與勾號 | 已回報完成的任務 |
| 移動中的金色區塊 | 任務正在執行，但未取得可信總量，不代表百分比 |
| 有數字的個別進度條 | 已驗證的完成數／總數 |
| `50% tasks` | 四項任務中完成兩項，不等於總工作量已完成一半 |
| 僅計時／未收到回報 | 模型尚未提供任務資料，計時可依可觀測的工作狀態顯示 |
| 連線中斷 | 最後一次已知結果，不是即時資料 |

送出新訊息時重置上一輪任務及計時；僅輸入草稿不會重置。工作完成後保留結果，直到下一次送出訊息。Balanced 模式的簡單問答不需要額外回報。

## 7. 更新與移除

已有 Git 版本時，在原專案目錄執行：

```powershell
git pull --ff-only
npm run build:web-extension
```

到瀏覽器擴充套件管理頁重新載入**原本那個**擴充套件，再重新整理 ChatGPT，檢查版本。不要先移除舊擴充套件，否則可能清除配對設定。本次更新請再執行一次 `.\Install-AutoStart.cmd`，以更新登入排程並沿用原有憑證。新版採 GUI 啟動器，不需顯示主控台；系統匣專屬進度圖示以綠點表示連線就緒、琥珀點表示等待或異常。後續若只更新 Relay，從系統匣選擇 Restart managed services，或重啟手動執行的服務。只更新擴充套件時不必重啟 Relay。

| Windows 常駐管理 | 在專案目錄執行 |
| --- | --- |
| 啟動 | `.\Start-Live.ps1` |
| 停止 | `.\Stop-Live.ps1` |
| 檢查連線 | `.\Check-Connection.ps1` |
| 更換 Runtime API Key | `.\Install-AutoStart.ps1 -Reconfigure` |
| 取消登入自動啟動 | `.\Uninstall-AutoStart.ps1` |
| 同時清除憑證 | `.\Uninstall-AutoStart.ps1 -RemoveCredentials` |

若不再使用面板，可另外在瀏覽器停用／移除擴充套件，並在 ChatGPT 外掛程式設定中中斷不再需要的 MCP。

## 常見問題

| 現象 | 如何處理 |
| --- | --- |
| Open extension to pair | 儲存全域設定，使用該對話的配對指令 |
| Relay 或 Tunnel 顯示 False | 檢查系統匣及日誌，確認執行檔路徑、權限與憑證，重啟管理服務 |
| `Session terminated` | 先確認本機服務與 Tunnel 就緒，再重新整理或重連 ChatGPT MCP，實際測試一次工具呼叫 |
| MCP 回傳 OK，但沒有面板 | 重新整理網頁，開啟擴充套件「進度面板診斷」，按「重新檢查」與「複製診斷結果」，檢查 Relay、掛載與可見性 |
| 只有計時，沒有任務 | 確認這則工作已啟用正確 MCP 且送過回報指令；簡單問答可能本來就不回報 |
| 電腦睡眠或關機 | 本機無法提供服務；需要持續開機，或改用受保護的常駐主機 |

## 隱私與相容性

擴充套件觀察輸入框與可見控制項，不讀取對話歷史或 Cookie。Relay 僅於記憶體保留必要的進度資料，最後回報後最長 24 小時，重啟會清除。配對碼是私人進度通道憑證，不是帳號密碼；避免在任務名稱放敏感內容。Windows 金鑰儲存在本機，瀏覽器設定依使用者設定檔保存。取消配對不等於撤銷已分享出去的配對碼。

v0.3.3 已在一個真實 ChatGPT 網頁對話驗證 MCP 到面板的顯示；v0.3.5 的對齊與活動條已通過本機 Chromium 渲染測試。v0.3.5 實際 Edge 畫面、重開機及 Watchdog 完整驗收仍待確認，不能保證所有 ChatGPT 版面相容。此擴充套件不會安裝進 Windows 的原生 ChatGPT App 輸入框。

[開發者技術文件與測試](web-development.md) · [回報模式與省量測試](token-efficiency.md)
