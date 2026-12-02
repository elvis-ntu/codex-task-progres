# Mobile progress verification / 手機進度驗證

Date / 日期：2026-12-01（Asia/Taipei）

Base / 修改前基準：`d9ac24c888a6680b6b765e04237c82f358b49627`

## Scope / 範圍

The viewer was exercised against the actual Node relay and MCP SDK HTTP client, using Playwright WebKit 26.5 in a Linux environment with mobile/touch settings. Inline-card checks used a controlled MCP Apps host implementing the standard bridge. They did not use the production ChatGPT iPhone app.

本輪使用真正的回報服務，再以 WebKit 手機／觸控視窗驗證介面。內嵌卡片透過受控的 MCP Apps 宿主測試橋接。**尚未在實體 iPhone 或原生 ChatGPT App 驗收，也未替換已連接的線上 MCP 服務。**

## Before and after / 修改前後

| Check / 檢查 | Before / 修改前 | After / 修改後 |
| --- | --- | --- |
| `GET /mobile` | HTTP 404 | HTTP 200, responsive viewer / 手機檢視器 |
| MCP tools | `report_task_progress` only; text `OK` | Existing reporter plus one-card opener and app-only reader / 新增卡片入口與介面專用讀取工具 |
| Smartphone display | No Live viewer entrypoint / 無 Live 手機入口 | Same state in Safari viewer or compatible MCP Apps card / 共用同一份進度 |
| Reader credentials | Extension uses reporting capability | Separate derived read capability for mobile links / 手機使用獨立衍生的唯讀憑證 |

## Executed checks / 已執行驗證

| Command / 指令 | Result / 結果 |
| --- | --- |
| `npm test` | 31 passed, 0 failed / 31 項通過 |
| `npm run test:mobile` | 10 passed, 0 failed; included in the 31 above / 已包含於上列 31 項 |
| `MOBILE_TEST_BROWSERS=webkit npm run test:mobile:browser` | 6 passed, 0 failed: one enclosing workflow and five subtests / 一個完整流程及五個情境，無頁面例外 |
| `git diff --check` | Passed / 通過 |

The browser runner accepts `MOBILE_TEST_PLAYWRIGHT` for an existing Playwright installation and `MOBILE_TEST_WEBKIT` / `MOBILE_TEST_CHROME` for explicit browser executables. This environment used a user-local WebKit launcher and libraries; standard installations do not need these overrides. The runner defaults to Chromium and WebKit. This record claims **WebKit only**: Chromium could not launch because the environment denied its Unix process-singleton socket.

瀏覽器測試涵蓋：

- 真正的 MCP 回報後，手機讀取正確的完成數、子項計數、百分比與時間。
- 320、390、430 與 844 CSS 像素寬度；兩倍文字大小；長標題換行；觸控按鈕高度至少 44 CSS 像素。
- 未知工作量不顯示百分比；進行中即使計數已滿仍最高 99%；標記完成後才顯示 100%。
- 中斷與結束後保留資料、停止計時；下一輪初始回報切換為新任務。
- 離線保留快照並標示失聯，恢復連線後重新讀取。
- 可見性事件模擬：隱藏時不輪詢，回到前景後立即同步。這不是實體手機鎖定測試。
- 服務資料過期後標示失效，保留上一份快照供參考。
- 唯讀連結不顯示擁有者指令；標題中的 HTML 只當成文字；剪貼簿不可用時可手動複製；不安全的 HTTP 網頁不傳送檢視憑證。
- MCP Apps 握手、介面工具讀取、`ping`、不支援工具橋接時的快照備援，以及雙向 JSON-RPC 相同 ID 的 teardown。

Relay tests also cover reconnecting actual MCP clients without a retained transport session, independent channels, stale-sequence rejection, viewer write rejection, header-only API authorization, configured public origins, and script-hash CSP.

An initial browser run found a test-harness error: a synthetic `document.hidden=false` override remained during later navigation, triggering a read while the old document unloaded. A minimal reproduction isolated it. The harness now restores native visibility in `finally`; the strict no-page-error assertion remains enabled.

## Screenshots / 畫面

The bilingual README screenshots are actual WebKit renders of explicitly supplied test reports, with no user data. They show the new viewer, not a physical phone or an updated hosted deployment.

中英文 README 圖片為 WebKit 實際渲染的測試資料，未包含使用者的配對碼或任務資料。不能將它們當作 iPhone 真機或線上部署已更新的證據。

## Still requires acceptance / 尚待驗收

1. Deploy this revision to the existing long-running HTTPS relay and refresh MCP tool discovery.
2. Confirm the previously connected service accepts a fresh initial report. The observed `McpServerError: Session terminated` was not reproduced locally; this change does not establish its live-service root cause.
3. Complete the physical Safari and native ChatGPT checklists: [English](mobile-progress.en.md#verification-and-iphone-acceptance) / [繁體中文](mobile-progress.md#驗證與-iphone-驗收).

Source changes, browser tests, remote deployment, and physical-device acceptance are separate results.
