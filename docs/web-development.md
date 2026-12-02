# 網頁擴充套件 — 開發者技術文件

[安裝與使用](web-persistent-progress.md) · [English](web-development.en.md) · 繁體中文

這份文件提供維護者使用；一般使用者請從安裝手冊開始。

## 架構與資料安全

- `live-server.mjs`：單一 Node Relay，提供 `/mcp` 及具 Bearer 憑證的 `/progress-state`，預設只監聽本機。通道以雜湊識別，進度儲存在記憶體，最多 128 個通道、最後回報後 24 小時；重啟會清除快照。
- `live-state.mjs`：驗證回合 ID、序號、任務名稱、狀態與可信計數。第一筆 sequence=0、running；後續遞增序號，`patch=true` 依名稱合併，其餘情況完整替換。以 ended/interrupted 結束，空 patch 保留任務列。
- `web-extension/pairing.mjs`：以瀏覽器本機的私有種子及 HMAC-SHA-256 為每個對話衍生獨立通道。個別設定與停用優先，種子不傳給 Relay；更換服務網址會輪替種子。
- `web-extension/background.mjs`：驗證訊息來源、取得對話配對並輪詢服務，不呼叫模型。Content script 僅觀察輸入框與可見控制項，不讀取聊天歷史、Cookie 或攔截站台流量。
- `web-extension/dock.mjs`：辨識安全的輸入框容器（含無 ID 的 ProseMirror），在正常版面流掛載，宿主重建時恢復。不確定時不使用浮層強制掛載。
- `web-extension/turn-lifecycle.mjs`：觀察可辨識的送出與忙碌事件，重置本機計時並淘汰舊快照。極短回合未觀測到停止控制項時，以等待期限處理，不宣稱精確模型運算時間。
- `composer-progress.mjs` 與 CSS：保留各任務 DOM 元件、統一欄寬。未知總量使用活動條；整體採明確標記的已完成任務比例，不代表總工作量。結束或斷線停止動畫。
- Windows 安裝器與 Supervisor：目前使用者的登入排程（GUI 子系統啟動器）、DPAPI 加密 Runtime API Key、受管理的子程序、5～120 秒退避重試，分別檢查服務存活與就緒。啟動器以 CreateNoWindow 建立 PowerShell 子程序，並保留 Job Object 管理；專屬 16/24/32/48/64px ICO 進度圖示用綠點／琥珀點區分就緒與等待。系統匣無法驗證 ChatGPT MCP Session；金鑰僅交給 Tunnel 子程序。

通道憑證應保持私人使用，任務名稱避免敏感資訊。開發用 Relay 並非正式多租戶服務，不應直接對外公開。

### Native Session（v0.4.7 main，預覽功能）

本機 Balanced 模式可省略 Channel Key，以 Native Messaging 取得本機憑證、經 Relay 驗證配對票證，並透過已驗證的 Connector iframe 握手。2026-12-02 已有一次真實新視窗、新對話成功顯示任務清單及 100% 結束狀態；多輪、並行隔離及其他宿主仍待實機驗收。詳見 [設計與限制](native-session-pairing.md)、[Q&A](web-chat-faq.zh-TW.md)。

### 舊模式：新對話免手動貼上與自動停止（v0.3.7，歷史設計）

啟用全域自動配對，勾選「自動準備首次回報設定」及「直接輸入需求，自動附加設定」，儲存一次。之後一般新對話可先於本機準備獨立通道，等到有實際純文字需求時，依輸入、貼上或輸入法完成事件自動附加可見回報設定；不需另送設定訊息。既有授權不會被擅自變更，擴充套件不會代送、攔截送出或替你選取宿主工具。若 MCP 不可用或準備不及，仍以本機計時備援。暫時對話與不支援路徑不適用。

**結束保護：** 宿主停止控制項持續消失達 2.5 秒後，若 Relay 仍回報執行中，面板會鎖定最後確認的快照並顯示已中斷，停止計時及動畫；不會將未完成任務改成完成。遲到的正式結束回報仍可被接受。此判斷依宿主 DOM，真實 Edge／Chrome 第一輪與停止行為仍需實機驗收。

**限制：** 本版免除手動複製貼上，不代表回報設定文字已從對話消失，亦無法保證 ChatGPT 在每個新對話自動載入 MCP。

## 版本變更

| 版本 | 主要功能 |
| --- | --- |
| 0.4.7 | main 整合 Native Session 預覽、雙平台放大圖示、中英文文件；2 項圖示／建置測試通過 |
| 0.4.6 | 統一透明圓角品牌圖示、中英文安裝手冊及 Q&A |
| 0.4.5 | 修正上一輪終止後本機觀察未結束的生命週期問題 |
| 0.4.4 | 相容實際觀察的巢狀 Connector Sandbox 來源 |
| 0.3.7 | 首次輸入自動附加、本機預配對、停止保護；12 項聚焦回歸測試通過，實機驗收待完成 |
| 0.3.6 | 新對話暫時配對、確認實際送出標記、選擇性可見草稿附加與全域診斷；實機驗收待完成 |
| 0.3.5 | 執行中活動條、固定欄寬、明確的任務完成比例、窄面板雙行排列、持續動畫 |
| 0.3.4 | 新訊息重置舊進度，抑制延遲及重新整理後的過時快照 |
| 0.3.3 | 語意輸入框辨識與重新掛載、整合全域配對、內建診斷 |
| 0.3.0 | 全域設定、獨立自動配對、可見回報草稿、Windows 登入自啟管理 |
| 0.2.0 | main 分支的初版 Chrome／Edge 個別配對面板 |

## 測試

在main 分支的專案目錄執行：
```bash
npm ci
npm test
npm run benchmark:progress
npm run build:web-extension
```
選用實際瀏覽器測試：安裝 Python Playwright 與 Chromium 後執行 `python composer-render.browser.py`；可設定 `COMPOSER_TEST_CHROME` 指定瀏覽器執行檔。若有 Node Playwright，可執行 `node composer-progress.browser.mjs` 測試本機 Codex 預覽頁。Windows 測試：`powershell.exe -NoProfile -File windows/Test-Live.ps1`。

目前驗收：2026-12-02 真實 Edge 新視窗、新對話顯示 connected、3/3 完成、100% 與個別計時。v0.4.7 圖示與建置 2/2 測試通過；整套回歸及新圖示實機顯示尚未重跑。

歷史證據：v0.3.3 已在一個真實 ChatGPT 網頁帳號確認三項 MCP 任務完成的畫面；v0.3.4 合成宿主回合測試曾執行，完整整合測試檔上傳失敗，repo 未包含該完整 fixture；v0.3.5 本機 Chromium 14/14、相關 Node 回歸 19/19。這些是先前的紀錄，不是本次文件提交重新執行全套測試的結果。Windows 實際重開機、Watchdog、新對話及 v0.3.5 實際 Edge 驗收仍待完成。

## 實機驗收

必須同時觀察工具回報與真實顯示，不能只看 MCP 回覆 OK。測試送出按鈕、Enter、中文輸入法／Shift+Enter、簡單問答、新對話隔離、捲動、不同寬度、輸入框重建、延遲快照、結束保留、斷線恢復、登入自啟及監控重啟；記錄宿主／瀏覽器版本與 commit。ChatGPT Work、原生桌面介面分開驗收。

[省量技術文件](token-efficiency.md) · [回報指引](../REPORTING.md) · [GitHub 歷史紀錄](https://github.com/elvis-ntu/codex-task-progres/commits/main/)
