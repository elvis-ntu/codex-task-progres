# 一鍵設定 / One-click settings (v0.4.12)

## 日常操作

開啟 Task Progress 工具列圖示，直接點選一個模式：

- 停用：停用全域回報，保留既有授權及讀取識別。
- Eco：僅本機計時，保留既有授權。
- Balanced：主要工作里程碑（建議）。
- Detailed：有實際變化的工作狀態與已驗證子項計數。

沒有「儲存全域設定」按鈕，也沒有另行勾選全域啟用及 Native Session 的必要。模式高亮以實際儲存值為準，失敗會顯示原因並還原顯示。可直接關閉設定視窗。例行切換不需要重連或重輸金鑰。

已停用或新建的本機設定點 Balanced/Detailed 時，預設 Native。若此前已啟用舊版配對，保留舊版連線方式；進階設定可明確選 Native，不會自行啟用文字附加。舊版的個別對話停用與配對設定仍優先。全域停用並非刪除個別設定。

首次需要瀏覽器授權時，透過瀏覽器正式的擴充套件設定頁點「允許瀏覽器連線」，核准必要的權限。這是瀏覽器安全授權，而非額外的儲存確認。授權拒絕或本機宿主未安裝時保持原有設定，顯示明確原因。不能因權限已授予而自動推定使用者同意啟用。

## English

Choose a mode directly: Off, Eco, Balanced or Detailed. The verified saved state determines the selected button. No global Save action. Existing native authorization and seed survive routine cadence changes and pausing. Previously disabled local settings use Native by default when explicitly enabled. Active legacy users keep their transport until explicitly changed under Advanced. Existing conversation-specific opt-outs and bindings take precedence.

Missing browser permissions are the only normal reason to visit the official extension settings tab for an explicit permission gesture. The worker persists authorized changes, not the popup. Denied permission, host verification failure, stale consent, or storage failure is surfaced instead of showing an uncommitted enabled state. The Windows host still requires the one-time installer and Relay; this release does not change the Relay protocol.

## Verification and release boundary

- User-provided sanitized diagnosis: extension v0.4.11, saved global config present, global enabled false, native false, reader identity present, native credential absent, no explicit override, mounted/visible composer, global-disabled. Checkboxes were a draft until Save; closing restored the saved state.
- [Red targeted run 47087280048](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47087280048): 1/8 passed before worker transactions existed.
- [Initial green run 47087532354](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47087532354): 8/8 targeted passed. [Initial browser run 47087532403](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47087532403) found a storage read-back equality defect despite Node 146/146. Canonical comparison avoids interpreting key-order changes as a failed write.
- [Revised targeted run 47087799741](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47087799741): 10/10 passed on the direct-button implementation. [Installed browser gate 47087799417](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47087799417) checks actual rendered rows, mode persistence, close/reopen and upgrades; consult its actual result.
- The installed-browser fixture uses real Chromium, the built extension, production local Relay/MCP and an isolated Linux Native Messaging host with synthetic ChatGPT. Most functional scenarios pregrant permission; a separate unmodified-manifest scenario checks pending and cancel behavior. The original headless runtime.openOptionsPage harness failed to observe a tab; the new explicit extension-owned tabs.create helper is tested from an actual trusted extension page. The official options entry remains available as a fallback. Headless tests cannot establish actual Windows/Edge/ChatGPT or the native interactive permission dialog acceptance.

Relay remains v0.4.10-experimental. Update the same loaded extension directory and Reload; do not remove the installation. The original extension ID and verified browser seed are retained.

## 實機排除與維護 / Real-machine troubleshooting

**只重啟常駐服務：** 在正式安裝目錄且沒有工作進行時執行 `.\Restart-Live.ps1`。它先核對目前安裝路徑，再等待受管理的服務停止並確認正確 Relay 版本重新啟動。不更新程式、不重新註冊排程、不改金鑰。重啟後重新整理 Edge 的 ChatGPT 對話頁。

若首次授權後仍顯示停用，請先核對真正載入的 Edge ID、Native Host 註冊與本機 Relay。請從 ChatGPT 對話頁取得診斷，而不是擴充套件設定分頁。詳見 [中文 Q&A](web-chat-faq.zh-TW.md)。

**Restart managed services only:** From the registered checkout while idle, run `.\Restart-Live.ps1`. It validates the installation, waits for managed services to stop, then verifies the expected Relay on startup. No source update, task re-registration or credential changes. Refresh the ChatGPT tab in Edge afterward.

If the selected mode remains Off after permission approval, verify the active extension ID, native host registration and Relay. Diagnose from a real ChatGPT conversation rather than the extension settings tab. [English FAQ](web-chat-faq.en.md).
