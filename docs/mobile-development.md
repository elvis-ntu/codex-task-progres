# 手機 Relay — 開發者參考

[使用者安裝手冊](mobile-progress.md) · [English](mobile-development.en.md) · 繁體中文

手機介面與桌面瀏覽器擴充套件共用同一個即時回報服務。可以在 Safari 開啟私人進度頁，也可以在支援 MCP Apps 的 ChatGPT 對話中，明確要求開啟一張即時卡片。後續回報更新同一個檢視器，不需要每個里程碑都再建立一張卡片。

這是以 iPhone 使用情境設計的實作，仍需真機驗收。它不會把進度條安裝到原生 ChatGPT iPhone App 的輸入框上方。內嵌卡片的位置、是否提供全螢幕，均由宿主決定；OpenAI 也說明，手機上的子母畫面請求可能會改以全螢幕顯示。[OpenAI 介面指引](https://developers.openai.com/plugins/concepts/ui-guidelines) · [顯示模式說明](https://developers.openai.com/plugins/reference#request-another-presentation-mode)

## 選擇顯示方式

| 使用介面 | 設定方式 | 如何取得進度 |
| --- | --- | --- |
| iPhone Safari | 開啟已部署的 `/mobile`，建立配對或開啟私人檢視連結 | 網頁透過 `/progress-view` 讀取同一個服務，不需安裝瀏覽器擴充套件。 |
| ChatGPT 對話 | 先在網頁端連接新版 MCP 服務，再於支援的對話明確要求開啟即時卡片 | `open_task_progress` 開啟一次卡片，卡片再透過 MCP Apps 橋接呼叫僅供介面使用的 `read_task_progress`。 |
| 既有 Chrome／Edge 擴充套件 | 保留目前的配對與回報指令 | 原本的 `report_task_progress` 與 `/progress-state` 維持相容。詳見[網頁常駐進度](web-persistent-progress.md)。 |

Safari 檢視器是獨立網頁，可以在它與 ChatGPT 之間切換。若要建立可重複開啟的檢視捷徑，先選擇 **複製唯讀連結**，用 Safari 開啟該連結，再從分享選單將這個頁面加入主畫面。擁有者設定只保存在目前分頁的工作階段，不會自動帶到獨立的主畫面 App。加入主畫面不代表已支援離線進度、背景執行或推播通知。[Apple 主畫面操作說明](https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/ios)

## 1. 啟動新版回報服務

使用能持續執行 Node 程序的電腦或主機服務。在 repo 目錄安裝鎖定版本的相依套件，再設定外部可連線的 HTTPS 網址來源。

### macOS 或 Linux 終端機

```bash
# 依 package-lock.json 安裝相依套件。
npm ci

# 將 YOUR_HOST 換成自己的 HTTPS 反向代理或通道網域。
# 只填網址來源，不要加上 /mcp 或 /mobile。
export PUBLIC_ORIGIN=https://YOUR_HOST

# 同一台電腦上的代理服務可轉送到這個本機監聽位址。
export HOST=127.0.0.1
export PORT=8789
npm run live
```

### Windows PowerShell

```powershell
# 依 package-lock.json 安裝相依套件。
npm ci

# 將 YOUR_HOST 換成外部可以連線的 HTTPS 網域。
$env:PUBLIC_ORIGIN = 'https://YOUR_HOST'
$env:HOST = '127.0.0.1'
$env:PORT = '8789'
npm run live
```

`PUBLIC_ORIGIN` 告訴伺服器，產生檢視連結時要使用哪一個公開網址來源；伺服器不會從請求的 `Host` 標頭推測。設定這個變數不會自動部署服務或建立通道。上述命令會在前景執行；若要在關閉終端機後繼續服務，請使用主機平台或程序管理服務維持執行。

將公開 HTTPS 網址轉送到**同一個 Node 程序**，包含 `/mcp`、`/mobile`、網頁使用的資源，以及 `/progress-view`。若桌面擴充套件也使用這個服務，還要包含 `/progress-state`。容器或主機平台若要求監聽所有網路介面，可在該部署中設定 `HOST=0.0.0.0`，並透過平台的 HTTPS 入口提供服務。依個人回報服務的使用範圍設定部署層的存取控制與請求限制。

目前狀態保存在單一程序的記憶體中，重新啟動會清除進度；多個獨立副本不會自動共用資料。因此，直接把目前程式放進短時間運作、各自擴展的 serverless function，並不會得到可持續保存進度的服務。[回報服務實作](../live-server.mjs) · [狀態實作](../live-state.mjs)

在 iPhone 開啟 `https://YOUR_HOST/mobile`。手機上的 `127.0.0.1` 或 `localhost` 指的是手機本身，不是執行 Node 的電腦。只開放 `/mcp`、未提供手機網頁及讀取 API 的通道，無法支援 Safari 檢視器。

## 2. 先在網頁端連接 MCP

依 ChatGPT 目前的自訂 MCP／外掛連線流程，連接 `https://YOUR_HOST/mcp`，並使用與 iPhone 相同的帳戶及工作區。連線必須指向即時回報服務，不是用 `npm run card` 啟動的獨立快照卡片服務。

升級既有部署後，重新啟動回報服務，並重新整理或掃描連線的工具資訊。確認服務提供以下工具：

| 工具 | 使用者 | 用途 |
| --- | --- | --- |
| `report_task_progress` | 助理 | 透過既有配對通道寫入已驗證的里程碑。 |
| `open_task_progress` | 使用者明確要求後，由助理呼叫 | 讀取配對通道，開啟一張即時卡片。 |
| `read_task_progress` | 卡片介面 | 以檢視權杖讀取；`visibility: ["app"]` 使它不出現在助理可呼叫的工具清單中。 |

助理的工具清單沒有列出介面專用的 reader 是正常情況。如果只看到 `show_task_progress`，代表連到的是快照卡片服務，不是即時回報服務。

OpenAI 的自訂 MCP 文件目前將建立連線指向網頁端，手機 Work 指南則說明可以在手機使用已連接的外掛。這是不同操作：完成網頁端設定，不等於每個帳戶、每個手機宿主版本都已驗證自訂 UI。若即時卡片無法使用，可以用 Safari 檢視同一個進度通道。[自訂 MCP 連線](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) · [在手機上使用 Work](https://developers.openai.com/training/walkthroughs/working-on-your-phone)

## 3. 在 iPhone 配對對話

1. 用 Safari 開啟已部署服務的 `/mobile`。
2. 點選 **建立手機配對**。網頁會在本機產生 32 位元組的隨機寫入通道；這是進度的存取憑證，不是 ChatGPT 帳戶密碼。
3. 在 **配對與回報設定** 中選擇 **平衡 · 主要里程碑**（Balanced），只回報初始計畫、主要里程碑與結束狀態。需要較密集的已驗證計數時，再選擇 **詳細 · 可驗證的進度變化**（Detailed）。
4. 點選 **複製配對指令**，將產生的指令貼到要追蹤的 ChatGPT 對話一次，並選取已連接的 Task Progress Live 外掛。
5. 請助理執行包含三個可驗證步驟的小任務。保留 Safari 進度頁，或明確要求 ChatGPT 為這個配對開啟即時進度卡片。

既有桌面配對可以繼續使用原本的回報指令。要在手機接續該配對，展開 **接續已配對的對話**，將原本的 64 字元通道填入 **配對碼**，再點選 **使用這組配對**。唯讀檢視權杖不是寫入配對碼。每個對話應使用自己的通道；不同對話共用同一個通道時，新的回合會取代先前顯示的回合。

調整回報頻率只會更新本機產生的指令；請將新指令複製並貼回 ChatGPT，助理才會依新模式回報。如果瀏覽器無法自動寫入剪貼簿，網頁會顯示可選取的文字，方便手動複製。

擁有者設定使用 `sessionStorage`，通常可在同一分頁重新整理後保留；但關閉分頁或瀏覽器工作階段消失後，可能需要重新配對。可以從自己對話中已貼過的指令取回原本通道，使用 **接續已配對的對話** 恢復，或透過私人唯讀連結保留檢視功能。如果瀏覽器不允許儲存，網頁會提示重新整理後需再次配對。**清除此頁配對** 只移除本機擁有者設定，不會撤銷已分享的憑證。

開啟唯讀檢視連結會進入檢視器，不會開啟擁有者設定。連結不會透露原本的寫入通道，也不授予修改該通道進度的權限。

## 回報與顯示行為

回報協定維持不變：

- 每個新的多步驟回合使用新的 `turnId`，以 `sequence: 0`、`status: "running"` 和初始任務清單開始。
- 後續已接受的回報使用遞增的 `sequence`。`patch: true` 只傳送變動任務，任務標題保持一致。
- 需要重排或移除任務時，以 `patch: false` 傳送完整清單。
- 結束時使用 `status: "ended"` 或 `"interrupted"`；空的 patch 會保留最後任務清單。

檢視器顯示已回報的證據，不會讀取對話內容、推測未回報的工作或自行補上百分比。進行中的任務若不知道總量，整體百分比就不顯示。將回合設為結束或中斷，不會自動把任務改為完成，也不會強制變成 100%。

最後結果會保留。下一輪的第一筆回報送達後，畫面才切換到新回合。網頁隱藏時暫停輪詢，回到前景後立即重新讀取。讀取失敗時保留最後結果並標示連線問題，不會把舊資料當成已成功更新的即時狀態；這也不代表 iOS 暫停網頁時仍能在背景輪詢。

選用的即時卡片遵循同樣規則。初始結果透過 `structuredContent.snapshot` 傳入，檢視權杖與檢視網址則透過只交給元件的 `_meta` 傳入。卡片後續以標準 `tools/call` 呼叫 `read_task_progress({viewToken})`，不用請語言模型產生每次重新整理。只有宿主宣告支援全螢幕時，才提供該操作。[MCP Apps 橋接](https://developers.openai.com/plugins/build/chatgpt-ui) · [工具可見性與結果資訊](https://developers.openai.com/plugins/reference) · [MCP Apps 規格](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx)

## 配對隱私與保存期限

寫入通道與檢視權杖的用途不同：

| 憑證 | 使用位置 | 持有者可以做的事 |
| --- | --- | --- |
| 寫入通道 | 貼到 ChatGPT 的回報指令、`report_task_progress` | 回報該配對通道的進度，因此回報指令應保持私人使用。 |
| 檢視權杖 | 卡片的元件資訊、`/mobile#view=…` 連結 | 讀取該通道的任務標題、計數與狀態，不能修改原本的通道。 |

檢視權杖以包含獨立用途標記的 SHA-256 衍生，並不是寫入通道本身。檢視連結仍應視為私人連結，因為持有者可以看到進度內容。權杖放在網址片段（`#` 後方），不放在查詢參數；讀取 API 時由網頁放入授權標頭。任務標題請避免放入密碼或敏感個人資料。

應用程式不加入分析追蹤，也不需要 ChatGPT cookies 或對話歷史。服務以雜湊作為索引，在記憶體中保留最少的進度狀態，最長到最後一次回報後 24 小時；讀取不會延長期限，重新啟動會清除狀態。清除網頁的本機配對，不會撤銷已分享出去的連結或寫入憑證。若配對已外流，請建立新通道、更新對話中的指令，並停止對舊通道回報。[狀態實作](../live-state.mjs)

## 排除問題

| 現象 | 檢查方式 |
| --- | --- |
| Safari 無法開啟網頁 | 確認公開 HTTPS 網域與代理／通道路由；手機要使用公開網址，不是 Node 電腦的 loopback 位址。 |
| 網頁開得起來，但沒有進度 | 確認同一個配對已有成功的初始回報；服務過期或重新啟動後不會保留舊快照。 |
| 回報成功，但沒有卡片 | 回報與顯示分開處理。明確要求 `open_task_progress`，或開啟 `/mobile`；確認宿主 UI 支援與工具資訊已更新。 |
| 只有 `show_task_progress` | 目前連到獨立的快照卡片服務，請改連即時回報服務的 `/mcp`。 |
| 卡片無法更新 | 檢查 MCP 連線及介面工具支援。卡片使用宿主橋接，因此 Safari 網路測試成功不代表此路徑已通過。 |
| 檢視連結開啟後沒有內容 | 確認連結與回報指向同一個服務、同一個通道，以及服務未重啟或過期。 |
| `Stale sequence` 或 `Turn retired` | 先確認最後成功接受的狀態，不要直接重送舊的 `sequence: 0`。延續目前回合時增加序號；真正開始新回合時才使用新的 `turnId`。 |
| `McpServerError: Session terminated` | 檢查已連接的服務，透過支援的連線流程重新整理或重新連接 MCP 工作階段；確認新的呼叫成功後，才能宣稱恢復。 |

`Session terminated` 是先前已連接服務在測試時回報的錯誤。這個觀察尚未確定根因，也不能用來證明 iPhone 不支援 UI。只更新 repo 檔案，不會同步更新或修復另外正在執行的部署。

若寫入請求逾時，是否已被伺服器接受可能不明；可行時先讀取目前狀態，不要假定寫入失敗，然後用較舊序號覆蓋後續結果。服務重新啟動後，應使用新的回合 ID 重新開始，不要延續已從記憶體消失的回合。

## 驗證與 iPhone 驗收

本輪已通過 31 項核心測試，以及 WebKit 手機視窗的一個完整流程與五個情境（6 項）。範圍包含真正的 MCP 回報、唯讀憑證隔離、卡片橋接、重新連線、可見性事件與窄螢幕版面；實體 iPhone 及原生 ChatGPT 仍待驗收。完整的執行方式、畫面來源與限制見[驗證紀錄](mobile-verification.md)。

```bash
# 不需瀏覽器，驗證回報服務、MCP 工具與狀態規則。
npm run test:mobile

# 已安裝 Playwright 與 WebKit 時，驗證手機介面與橋接流程。
MOBILE_TEST_BROWSERS=webkit npm run test:mobile:browser
```

正式將自己的部署視為 iPhone 驗收通過前，請完成：

1. 記錄 iPhone 型號、iOS 版本、ChatGPT 版本、帳戶／工作區及已部署的 commit。
2. 在 Safari 建立配對，將指令貼入要追蹤的對話。
3. 執行三步驟任務，分別觀察成功的初始回報、中途更新及最後結果。
4. 切換 App 或鎖定手機，再回到頁面，確認讀取最新狀態。
5. 中斷一項任務，確認保留中斷狀態，沒有被自動改為完成。
6. 開始下一回合，確認收到新初始回報後才取代上一輪結果。
7. 用另一個瀏覽器工作階段開啟唯讀連結，確認沒有擁有者或寫入控制。
8. 暫時中斷網路，確認最後結果標示無法連線或已斷線；恢復網路後確認重新取得資料。
9. 另外測試對話內卡片：確認同一張卡片持續更新、宿主支援的全螢幕操作，以及結束後的結果保留。

Safari 驗收與原生 ChatGPT 卡片驗收是兩個不同結果。桌面瀏覽器的手機尺寸模擬通過，不代表已完成實體 iPhone 或原生 App 驗收。
