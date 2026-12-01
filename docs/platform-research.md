# 跨平台進度顯示查證

查證日期為 2026 年 12 月 1 日。桌面情境包含 ChatGPT 桌面 App 的 Codex 與 Work。網頁情境包含 ChatGPT Chat、ChatGPT Work 和其中的 Codex Cloud。

## Claude Code 版可沿用的行為

Claude Code 版把面板放在輸入區上方，從 `TodoWrite`、`TaskCreate`／`TaskUpdate`、桌面原生 `update_plan` 或自訂 MCP `set_tasks` 取得資料。自訂工具用 `done/total` 表示可數進度，任務狀態更新後保留列順序，每輪由對應的工作回報進度。原生清單只有狀態時，進行中的任務顯示未知。專案 README 記載曾在 CLI 和桌面 Code 頁籤驗證，並將網頁 Code 標為未測。進度語意與顯示時機可沿用，畫面接入點依各宿主支援決定。[Claude Code Task Progress](https://github.com/elvis-ntu/claude-code-task-progress/blob/main/README.md)

## Codex CLI

- Codex CLI 0.172.0 的原生 `/statusline task-progress` 與 `/title task-progress` 可顯示 `Tasks 2/4`，資料來自該對話最新的 `update_plan`。程式以已完成的計畫步驟數計算，因此子項 `3/5` 或進度條需要另行顯示。`/statusline` 也可列出想保留的其他頁腳項目。[頁腳選項與測試](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/tui/src/bottom_pane/status_line_setup.rs#L593-L602)、[頁腳項目的格式化](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/tui/src/chatwidget/status_surfaces.rs#L849)、[完成數的格式化](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/tui/src/chatwidget/status_surfaces.rs#L1115-L1123)、[開發者指令](https://learn.chatgpt.com/docs/developer-commands?surface=cli#configure-footer-items-with-statusline)
- 0.171.0 起可在 `/statusline` 選用 MCP 狀態列。從 `/experimental` 開啟 **Custom status line** 以啟用 `tui_extensions_statusline`，重啟 CLI 後透過 **Choose a status line provider** 選取。本機安裝的 0.172.0 把這個旗標列為實驗功能，預設關閉。提供者須透過全域 MCP 設定或已安裝的外掛註冊到所連線的 App Server。[CLI 0.171.0 版本記錄](https://github.com/openai/codex/releases/tag/rust-v0.171.0)、[0.172.0 內建提供者指南](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/skills/src/assets/samples/create-statusline/SKILL.md)
- 提供者透過 `tools/list` 中的 `_meta["openai/ui"].entrypoints` 宣告一個 `statusline` 資源。CLI 會以 `resources/read` 傳入 `params._meta["com.openai/codex-statusline-state"]`，再以 `application/json` 資源讀取顯示文字或 UI 樹。資料包含目前顯示的 `.thread.id` 和代理工作狀態，可按對話讀取進度。成功後約每秒重新讀取，讀取逾時或失敗會停止更新，重新選取提供者可恢復。[協定欄位](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/skills/src/assets/samples/create-statusline/references/statusline.d.ts)、[提供者範例](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/skills/src/assets/samples/create-statusline/assets/statusline.py)、[0.172.0 內建提供者指南](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/skills/src/assets/samples/create-statusline/SKILL.md)
- **位置與列數**。0.172.0 的提供者可送出帶換行的文字與 `row` 的自動折行。宿主將內容放在輸入框下方。一般模式的頁腳總共可用兩列，獨立輸入區版面最多可用四列。提示與輸入內容會共用這個高度預算，可能只留一列給提供者。Claude 版透過 `AbovePrompt` 掛鉤在輸入框上方放自己的面板。Codex 提供者的掛載位置與可用高度均由宿主決定。[Codex 版面分配](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/tui/src/bottom_pane/chat_composer/composer_layout.rs#L27-L69)、[Codex 多列測試](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/tui/src/bottom_pane/chat_composer/status_surface_tests.rs#L225-L262)、[Claude AbovePrompt 實作](https://github.com/elvis-ntu/claude-code-task-progress/blob/db66693/hooks/register.tsx#L395)
- **刷新與保留**。提供者每次有一秒回應時間，成功後等待一秒才發送下一次請求。工作結束切回 `ready` 時，輪詢照常，宿主會繼續顯示提供者送出的最後結果。在生命週期方面，快照提供對話 ID 和代理狀態，回合 ID 與精確起訖時間由本機紀錄補足。外掛在紀錄出現前使用首次觀測到的工作時間，並在沒有結束事件時使用首次觀測到的停止時間。新回合由工作狀態切換或回合 ID 偵測，仍排隊或加入同一回合的訊息會跟著 Codex 的回合邊界顯示。[Codex 輪詢程式](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/tui/src/chatwidget/statusline_reader.rs#L275-L311)、[待命狀態刷新測試](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/tui/src/chatwidget/statusline_reader_tests.rs#L342-L380)、[代理狀態來源](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/tui/src/chatwidget/statusline_state.rs#L241-L254)
- **本機紀錄**。計畫透過已成功的 `update_plan` 或 `progress.mjs` 回報更新。自訂頁腳優先顯示計時及可驗證的摘要，有空間時才顯示其餘任務，並提供 `CODEX_TASK_PROGRESS_LAYOUT=compact` 供只需摘要的終端使用。缺少本機工作階段紀錄時，以宿主狀態提供觀測計時。[Codex 0.172.0 持久化規則](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/rollout/src/policy.rs)、[回報指引](../REPORTING.md#繁體中文)
- **驗證範圍**。以 0.172.0 官方標籤的實作與測試查證宿主行為。使用 `node --test progress.test.mjs` 啟動真正的 stdio 提供者與 reporter，以測試資料驗證計時、保留、重置、未知總數、單列摘要及對話隔離。另外以隔離設定啟動 Codex CLI 0.171.0-alpha.13.2 的 App Server，透過正式 MCP 資源介面，以測試資料驗證提供者探索、連續讀取、結束保留和新輪重置。使用者 Windows 終端的互動式畫面尚未驗收。

## ChatGPT 桌面 App

- 官方版本記錄指出，Codex 工作期間可在原生任務側欄查看計畫。`/goal` 有獨立的目標狀態列與暫停／恢復控制。使用 `update_plan` 回報步驟是在 Codex 對話中顯示任務進度的途徑，已驗證的子項數可保留在步驟名稱中。[桌面版版本記錄](https://learn.chatgpt.com/docs/changelog?type=chatgpt-desktop-app)、[長時間工作](https://learn.chatgpt.com/docs/long-running-work)
- Codex App Server 公開 `turn/plan/updated`，項目包含 `step` 與 `pending`、`inProgress` 或 `completed` 狀態。第三方客戶端可以用這個事件更新自己的介面。官方桌面 App 的擴充介面可用 MCP App 內嵌卡片，或在支援的 ChatGPT 對話使用 `thread` 入口開啟側面板。原生 Codex 任務側欄的版面由宿主負責。[App Server 事件](https://learn.chatgpt.com/docs/app-server#turn-events)、[外掛擴充介面](https://developers.openai.com/plugins/build/extensions)、[ChatGPT 與 Codex 的外掛支援](https://learn.chatgpt.com/docs/plugins)

### 輸入框正上方的常駐進度

桌面版的驗收位置是同一個聊天視窗內、輸入框正上方。面板在捲動歷史時應保持原位，尚無任務時顯示工作計時，收到計畫或回報後顯示任務明細與實際完成數。結束後保留結果，下次送出提示並開始新回合時重置。

Codex 桌面 App 在這個位置內建 `/goal` 的進度列，供目標模式控制與顯示。OpenAI 的公開 MCP 擴充規格提供側面板、內嵌內容及輸入框提及功能，目前未列出可將外掛任務進度掛到輸入框正上方的入口。官方桌面 App 的原生掛載仍待宿主支援。 [OpenAI MCP 擴充規格](https://github.com/openai/mcp-extensions/blob/main/typescript/README.md#ui-entrypoints) · [桌面目標進度列](https://learn.chatgpt.com/docs/long-running-work#steer-a-running-goal)

專案內的 `composer-progress.mjs` 可供能控制對話版面的客戶端掛載。本機預覽讀取指定對話的工作紀錄和回報，自回合開始事件起計時。以無頭 Chromium 在兩種視窗寬度驗證捲動定位、任務計數、未知總數、結束保留及新回合重置。測試範圍是專案管理的預覽版面。

Windows 桌面使用者可先使用獨立進度視窗，跟隨指定的 Codex 視窗，並從本機紀錄更新計時與任務。官方桌面 App 的原生掛載需求另外追蹤。 [Windows 桌面進度視窗](../README.zh-TW.md#windows-桌面進度視窗) · [openai/codex #64925](https://github.com/openai/codex/issues/64925)

## ChatGPT 網頁與 Codex Cloud

- Codex Cloud 可從網頁或桌面選擇 **Work in → Cloud** 啟動和回到同一個雲端工作。每個雲端任務有獨立工作環境。對有程式庫的任務，把回報規則放在程式庫的 `AGENTS.md` 可隨專案提供給 Codex。原生對話中的階段訊息也適用於純 Chat 或 Work，可依已驗證的工作量印出目前計數與文字進度條。[Codex Cloud](https://learn.chatgpt.com/docs/cloud)、[AGENTS.md 指南](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
- 想在 Chat 或 Work 顯示圖形卡片，可讓 ChatGPT 呼叫 MCP 工具，透過 `_meta.ui.resourceUri` 內嵌 UI 資源。預設卡片在對話內，由 `ui/notifications/tool-result` 接收工具結果。用單次狀態作為唯讀卡片時，可以直接在工具呼叫時計算。若要讓同一張卡反映後續回報，可另外把進度儲存在獲授權的服務，讓卡片讀取最新值。官方文件說明的是外掛自己的工具和資料，後續回報須由工作流程提供。[內嵌顯示模式](https://developers.openai.com/plugins/concepts/ui-guidelines#inline)、[MCP UI、工具橋接及狀態](https://developers.openai.com/plugins/build/chatgpt-ui)
- 自訂網頁 MCP 連線需要可連到的 HTTPS Streamable HTTP 端點，或 Secure MCP Tunnel。完整的自訂 MCP 讀寫需要 Business、Enterprise 或 Edu 與相應權限。OpenAI 目前列出 Pro 可連接唯讀或 fetch 的自訂 MCP，寫入是否要求確認取決於權限和動作情境。可把純計算、無儲存的卡片作為唯讀路徑，確實執行資料寫入的工具應標明寫入，並用各帳戶允許的方式連線。[連線測試](https://developers.openai.com/plugins/deploy/connect-chatgpt)、[帳戶與權限說明](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)、[工具註記](https://developers.openai.com/plugins/reference#annotations)

## 對本專案的含意

- 跨平台的共同資料可維持為階段標題、狀態、完成數和總數。每完成一個可驗證的單位就回報，總數未知時保留進行中狀態。這組資料同時適用於 Codex 計畫步驟、CLI 狀態列和對話中的文字或內嵌卡片。
- CLI 可透過自訂 MCP 頁腳持續呈現工作進度。未啟用提供者的環境可使用原生 `task-progress` 欄位查看已完成步驟數。桌面原生側欄和網頁內文可以直接使用同一套計畫與階段回報規則。
- 目前的糖果卡片以每個里程碑當時的快照呈現。實機驗收應包含在 Chat 與 Work 各啟動一輪、在中途看到卡片，以及確認完成狀態。實際 ChatGPT 帳戶會使用各自連線的 MCP 服務。 [糖果卡片連線方式](in-conversation.md#桌面與網頁的糖果卡片)

## Combined Statusline（v0.4.0）

Codex 0.172.0 選用 MCP Provider 時，宿主以其 UI 樹取代原生狀態列，不會自動附加原生資訊。快照的 `config.statusline_items` 與 `thread.model/usage/approval`、`account.rate_limits` 等欄位可用來重建已選取的資訊。Git 分支由本機有界快取查詢。一般模式只有兩列總預算（提示亦會佔用），獨立輸入區版面最多四列；因此先輸出同一段總進度與原本資訊，才輸出個別任務條。不宣稱所有資訊都能在有限列數中同時完整顯示。詳見[整合式狀態列](combined-statusline.md)。
