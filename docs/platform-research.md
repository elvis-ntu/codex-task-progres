# 跨平台進度顯示查證

查證日期為 2026 年 12 月 1 日。桌面情境包含 ChatGPT 桌面 App 的 Codex 與 Work。網頁情境包含 ChatGPT Chat、ChatGPT Work 和其中的 Codex Cloud。

## Claude Code 版可沿用的行為

Claude Code 版把面板放在輸入區上方，從 `TodoWrite`、`TaskCreate`／`TaskUpdate`、桌面原生 `update_plan` 或自訂 MCP `set_tasks` 取得資料。自訂工具用 `done/total` 表示可數進度，任務狀態更新後保留列順序，每輪由對應的工作回報進度。原生清單只有狀態時，進行中的任務顯示未知。專案 README 記載曾在 CLI 和桌面 Code 頁籤驗證，並將網頁 Code 標為未測。進度語意與顯示時機可沿用，畫面接入點依各宿主支援決定。[Claude Code Task Progress](https://github.com/elvis-ntu/claude-code-task-progress/blob/main/README.md)

## Codex CLI

- Codex CLI 0.172.0 的原生 `/statusline task-progress` 與 `/title task-progress` 可顯示 `Tasks 2/4`，資料來自該對話最新的 `update_plan`。程式以已完成的計畫步驟數計算，因此子項 `3/5` 或進度條需要另行顯示。`/statusline` 也可列出想保留的其他頁腳項目。[頁腳選項與測試](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/tui/src/bottom_pane/status_line_setup.rs#L593-L602)、[頁腳項目的格式化](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/tui/src/chatwidget/status_surfaces.rs#L849)、[完成數的格式化](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/tui/src/chatwidget/status_surfaces.rs#L1115-L1123)、[開發者指令](https://learn.chatgpt.com/docs/developer-commands?surface=cli#configure-footer-items-with-statusline)
- 0.171.0 起可在 `/statusline` 選用 MCP 狀態列。從 `/experimental` 開啟 **Custom status line** 以啟用 `tui_extensions_statusline`，重啟 CLI 後透過 **Choose a status line provider** 選取。本機安裝的 0.172.0 把這個旗標列為實驗功能，預設關閉。提供者須透過全域 MCP 設定或已安裝的外掛註冊到所連線的 App Server。[CLI 0.171.0 版本記錄](https://github.com/openai/codex/releases/tag/rust-v0.171.0)、[0.172.0 內建提供者指南](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/skills/src/assets/samples/create-statusline/SKILL.md)
- 提供者透過 `tools/list` 中的 `_meta["openai/ui"].entrypoints` 宣告一個 `statusline` 資源。CLI 會以 `resources/read` 傳入 `params._meta["com.openai/codex-statusline-state"]`，再以 `application/json` 資源讀取顯示文字或 UI 樹。資料包含目前顯示的 `.thread.id` 和代理工作狀態，可按對話讀取進度。成功後約每秒重新讀取，讀取逾時或失敗會停止更新，重新選取提供者可恢復。[協定欄位](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/skills/src/assets/samples/create-statusline/references/statusline.d.ts)、[提供者範例](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/skills/src/assets/samples/create-statusline/assets/statusline.py)、[0.172.0 內建提供者指南](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/skills/src/assets/samples/create-statusline/SKILL.md)

## ChatGPT 桌面 App

- 官方版本記錄指出，Codex 工作期間可在原生任務側欄查看計畫。`/goal` 有獨立的目標狀態列與暫停／恢復控制。使用 `update_plan` 回報步驟是在 Codex 對話中顯示任務進度的途徑，已驗證的子項數可保留在步驟名稱中。[桌面版版本記錄](https://learn.chatgpt.com/docs/changelog?type=chatgpt-desktop-app)、[長時間工作](https://learn.chatgpt.com/docs/long-running-work)
- Codex App Server 公開 `turn/plan/updated`，項目包含 `step` 與 `pending`、`inProgress` 或 `completed` 狀態。第三方客戶端可以用這個事件更新自己的介面。官方桌面 App 的擴充介面可用 MCP App 內嵌卡片，或在支援的 ChatGPT 對話使用 `thread` 入口開啟側面板。原生 Codex 任務側欄的版面由宿主負責。[App Server 事件](https://learn.chatgpt.com/docs/app-server#turn-events)、[外掛擴充介面](https://developers.openai.com/plugins/build/extensions)、[ChatGPT 與 Codex 的外掛支援](https://learn.chatgpt.com/docs/plugins)

## ChatGPT 網頁與 Codex Cloud

- Codex Cloud 可從網頁或桌面選擇 **Work in → Cloud** 啟動和回到同一個雲端工作。每個雲端任務有獨立工作環境。對有程式庫的任務，把回報規則放在程式庫的 `AGENTS.md` 可隨專案提供給 Codex。原生對話中的階段訊息也適用於純 Chat 或 Work，可依已驗證的工作量印出目前計數與文字進度條。[Codex Cloud](https://learn.chatgpt.com/docs/cloud)、[AGENTS.md 指南](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
- 想在 Chat 或 Work 顯示圖形卡片，可讓 ChatGPT 呼叫 MCP 工具，透過 `_meta.ui.resourceUri` 內嵌 UI 資源。預設卡片在對話內，由 `ui/notifications/tool-result` 接收工具結果。用單次狀態作為唯讀卡片時，可以直接在工具呼叫時計算。若要讓同一張卡反映後續回報，可另外把進度儲存在獲授權的服務，讓卡片讀取最新值。官方文件說明的是外掛自己的工具和資料，後續回報須由工作流程提供。[內嵌顯示模式](https://developers.openai.com/plugins/concepts/ui-guidelines#inline)、[MCP UI、工具橋接及狀態](https://developers.openai.com/plugins/build/chatgpt-ui)
- 自訂網頁 MCP 連線需要可連到的 HTTPS Streamable HTTP 端點，或 Secure MCP Tunnel。完整的自訂 MCP 讀寫需要 Business、Enterprise 或 Edu 與相應權限。OpenAI 目前列出 Pro 可連接唯讀或 fetch 的自訂 MCP，寫入是否要求確認取決於權限和動作情境。可把純計算、無儲存的卡片作為唯讀路徑，確實執行資料寫入的工具應標明寫入，並用各帳戶允許的方式連線。[連線測試](https://developers.openai.com/plugins/deploy/connect-chatgpt)、[帳戶與權限說明](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)、[工具註記](https://developers.openai.com/plugins/reference#annotations)

## 對本專案的含意

- 跨平台的共同資料可維持為階段標題、狀態、完成數和總數。每完成一個可驗證的單位就回報，總數未知時保留進行中狀態。這組資料同時適用於 Codex 計畫步驟、CLI 狀態列和對話中的文字或內嵌卡片。
- CLI 優先讓原生頁腳從 `update_plan` 顯示已完成步驟，有自訂 MCP 提供者的環境可再顯示條狀進度與子項計數。桌面原生側欄和網頁內文可以直接使用同一套計畫與階段回報規則。
- 目前的糖果卡片以每個里程碑當時的快照呈現。實機驗收應包含在 Chat 與 Work 各啟動一輪、在中途看到卡片，以及確認完成狀態。實際 ChatGPT 帳戶會使用各自連線的 MCP 服務。 [糖果卡片連線方式](in-conversation.md#桌面與網頁的糖果卡片)
