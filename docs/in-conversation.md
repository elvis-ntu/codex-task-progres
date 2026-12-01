# 在 Codex 和 ChatGPT 使用任務進度

沿用 Claude 版的里程碑、完成狀態和已驗證計數。CLI 自訂頁腳採用 `solid` 樣式，桌面與網頁對話卡採用 `candy` 樣式。每次完成一個可驗證的單位才增加計數。總數未知時，顯示目前階段與已完成的里程碑數。 [Claude Code 版樣式](https://github.com/elvis-ntu/claude-code-task-progress#configuring-styles)

## Codex CLI 與桌面 App

在會長期保留的 repo 根目錄執行以下指令。外掛會安裝至 Codex 使用者層級，開啟其他專案的新對話也能使用 `Task Progress`。桌面也可在 Plugins 裡開啟 `Codex Task Progress` 本機市集，再安裝 `Task Progress`。

```powershell
codex plugin marketplace add (Get-Location).Path
codex plugin add task-progress@codex-task-progress
```

- **CLI** 在對話內輸入 `/statusline task-progress`，頁腳就能顯示 `Tasks 1/4`。如果還想顯示模型或工作目錄，可以在 `/statusline` 選單保留相應項目。
- **桌面 App** 在 Windows 啟動獨立的進度視窗，並用 **跟隨視窗** 將面板放在 Codex 的輸入區附近。面板使用本機回合紀錄和回報。原生任務側欄也可查看原生計畫，例如 `驗證測試 [2/5]`。 [Windows 桌面進度視窗](../README.zh-TW.md#windows-桌面進度視窗)

### CLI 自訂進度條

需要 Codex CLI 0.171.0 或更新版本與 Node.js 20.12 或更新版本。在 repo 根目錄把提供者註冊到 CLI 所連線的本機 App Server。

```powershell
codex mcp add task-progress -- node (Join-Path (Get-Location).Path 'statusline.mjs')
codex features enable tui_extensions_statusline
```

重開 CLI 並在新對話輸入 `/statusline`，依序選 **Choose a status line provider** 和 **Task Progress**。這個選擇會儲存在使用者設定。若要直接設定預設提供者，可在 `$env:CODEX_HOME/config.toml`（預設 `~/.codex/config.toml`）既有的 `[tui]` 區段加入下方設定。

```toml
[tui]
status_line_provider = { server = "task-progress", tool = "task_progress_statusline" }
```

若使用自訂 `CODEX_HOME`，在註冊命令的 `--` 前加入 `--env "CODEX_HOME=$env:CODEX_HOME"`，讓 MCP 程序使用同一份本機紀錄。自訂頁腳能讀取原生計畫的 `[done/total]`，也能讀取同一份 repo 內 `.reports/` 的主動回報。若要讓本機對話自動回報里程碑，請設定使用者的 `AGENTS.md`。 [回報設定](../REPORTING.md#繁體中文)

```text
Working 1m22s · Tasks 1/4 · 35% · ● 驗證測試 2/5 18s · █████╱╱╱╱╱╱╱╱╱
✓ 檢查輸入 1/1 12s · ○ 審查 · ○ 交付
```

`✓` 表示完成，`●` 表示進行中，`○` 表示待做。任務尚未回報時，頁腳會顯示 `Working` 和用時。回合結束後保留最後結果，下一輪開始時清除前一輪。結束的記錄尚未寫入時，頁腳會先凍結在觀測到的停止時間，再以本機記錄校正。當進行中任務總數未知時，整體百分比與進度條會省略。

自訂進度顯示在 Codex 的輸入框下方。第一列為摘要，宿主有空間才會顯示後續明細。若只想輸出摘要，請在既有的 `[mcp_servers.task-progress.env]` 設定表加入 `CODEX_TASK_PROGRESS_LAYOUT = "compact"`。若提供者讀取逾時，可從 `/statusline` 重新選取。 [官方頁腳指南](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/skills/src/assets/samples/create-statusline/SKILL.md)

## 桌面與網頁的糖果卡片

糖果卡片是隨對話捲動的進度快照。使用者明確要求在聊天中顯示快照時，可透過 `show_task_progress` 回報。本機 Codex 透過原生計畫和回報程式更新進度。在 repo 根目錄預覽卡片時，先啟動 MCP 服務。

```powershell
npm ci
npm run card
```

用瀏覽器開啟 `http://127.0.0.1:8787/demo`。服務預設只監聽本機，`/mcp` 提供 Streamable HTTP。連上 ChatGPT 時，使用可由 ChatGPT 存取的 HTTPS `/mcp` 端點，或依官方指南設定 Secure MCP Tunnel。工具只使用呼叫傳入的里程碑快照，無須同步本機工作紀錄。 [MCP Apps 連線指南](https://developers.openai.com/plugins/deploy/connect-chatgpt)

如要把糖果卡片註冊到本機 Codex 的共用 MCP 設定，先執行 `npm ci`，再執行下方命令。開啟新對話載入工具，是否能在對話內顯示卡片取決於宿主是否支援 MCP Apps。

```powershell
codex mcp add task-progress-card -- node (Join-Path (Get-Location).Path 'card-server.mjs') --stdio
```

將已部署的 HTTPS `/mcp` URL 傳給 `python package-plugin.py --mcp-url` 產生 `dist/task-progress-connected.zip`。有上傳權限時，在 **Admin console → Plugins → Add → Upload plugin** 上傳此 ZIP，然後在支援圖形 MCP 卡片的新 Chat 或 Work 對話使用 `Task Progress`。

如果使用 Sites 託管，執行 `npm run build:site` 會將同一份卡片和工具編譯成 `dist/server/index.js`。部署時使用自己的 Sites 專案，並在 `.openai/hosting.json` 宣告 `mcp` 能力。

只需要原生任務清單與文字回報時，執行 `python package-plugin.py` 產生不含服務連線的 `dist/task-progress.zip`。 [ChatGPT 外掛上傳說明](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt)

如果對話無法安裝外掛，直接貼下方提示也能使用相同回報方式。對 Codex Cloud 的 repo 工作，也可以把這段規則放進目標 repo 的 `AGENTS.md`。 [Codex Cloud](https://learn.chatgpt.com/docs/cloud) · [AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md)

## 試用

選用 `Task Progress` 並提供一個實際的多步驟任務。也可以把下面的文字放在任務描述前面。

> 請在這一輪追蹤任務進度。開始時列出可驗證的里程碑，有原生任務計畫時就更新計畫，並在目前階段標上 `[完成數/總數]`。若用對話訊息顯示，請在每次實際達成里程碑時用一行顯示完成階段數和目前計數，總數已知時加上文字進度條。結束時回報尚未完成的工作。

```text
進度 ███░░░░░░░ 35% · 1/4 項完成 · 驗證測試 2/5
```
