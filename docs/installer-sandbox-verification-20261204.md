# Installer sandbox verification / 安裝器沙盒驗證

2026-12-04 · **Release decision: NOT READY / 禁止正式發行**

## 繁體中文

此次重測的是實際曾交付的 OneClick Repair CMD 內嵌 JavaScript，不是尚未完成的公開版 Setup.exe。來源固定於原始碼 commit `7ba73ecf52ee9d4067eb5ad06295de5dd1d877de`。原交付 CMD SHA-256：`7702b783306e269c9537cb1676c24189929c338675831584f779d35b1a0df6f9`。直接解碼其內嵌 core.mjs 與 windows-host.mjs，保留原版，再複製一份獨立候選版修正。原版與候選版使用完全相同的測試。

| 實際執行 | 通過 | 失敗 | 跳過 |
| --- | ---: | ---: | ---: |
| 原交付 Repair payload：既有回歸 | 29 | 0 | 0 |
| 原交付 Repair payload：新增獨立介面稽核 | 14 | 3 | 0 |
| 沙盒修正候選版：全部測試 | 46 | 0 | 0 |

環境 Linux x86_64、Node.js v22.16.0。新增測試使用真實本機檔案、loopback HTTP 服務、子程序呼叫與模擬 Windows 設定。沒有真正的 PowerShell、Windows Task Scheduler、DPAPI、Edge 主機註冊或 OpenAI Tunnel。外部下載 DNS 失敗，無法完成實際完整 repo 建置與 Windows CMD 安裝。

### 已重現、修正並回歸的三個問題

1. Native Messaging manifest 的 type 不正確時，原 JS adapter 仍可能沿用；候選版檢查 stdio、正確 origin/registry manifest/executable、Relay identity/version/native 狀態，修復後再次驗證。OS 修復為模擬。
2. 已分類為 permanent 的啟動錯誤仍盲目重試三次；候選版先讀回服務狀態，若確定性錯誤仍未恢復，保留已完成階段及原因，不盲目重試。暫時性錯誤的重試與接續案例仍通過。尚未涵蓋所有 Windows 子程序錯誤分類。
3. 原來源 pin 清單漏掉 21 個直接的 browser build 輸入；候選版加入該固定 commit 的實際 Git blob hashes，並補入相關資源與維護腳本。此項測試是靜態覆蓋檢查，尚不是完整下載或已建置檔案的端對端完整性證據。

原始測試執行命令（沙盒 evidence archive 內的 repair/、candidate/；非 GitHub main 的測試路徑）：

```sh
cd repair
node --test installer.test.mjs node-path.test.mjs
node --test adapter-audit.test.mjs # expected failure on old payload
cd ../candidate
node --test installer.test.mjs node-path.test.mjs adapter-audit.test.mjs
```

實際候選版輸出：tests 46, pass 46, fail 0, skipped 0。原版新增測試：tests 17, pass 14, fail 3, skipped 0。完整原始執行紀錄、修正前後 payload、同一組測試與 diff 已封裝於本次對話的獨立稽核 ZIP；未發布為安裝檔。候選版 core SHA-256 `c2a59af0a7bec6df190d49313e08102a64a2c82ed603fad0fd7143da2e723751`；adapter SHA-256 `cb1f0d632ebf16ed5f6ed35692f4c53f14a42046f9f8b6646dd45094e12b3f4a`。

### 既有 CI 不等於完整安裝

查核 GitHub main commit [7d9e99d](https://github.com/elvis-ntu/codex-task-progres/commit/7d9e99d2d75ab213625f625708a692f4d68d33ed) 的五組 workflow 均 success。特別確認 [Windows deployment regression](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47276244880)（PowerShell parser、模擬排程與 relay diagnostics）和 [Installed Chromium extension acceptance](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47276244795)（實際 Chromium 新裝、升級、儲存、授權、憑證恢復、快速設定及 Node regression）。這些是該 main commit 的結果，不是新沙盒候選版的 Windows 結果；Chromium 使用測試頁面及本機測試服務。

### 正式發行阻擋條件

- 把安裝器納入可重建的 repo 發行流程，整合候選修正。當前 main 的原始 Install-AutoStart.ps1 仍包含可能回傳多個 node.exe 的 Get-Command，先前交付的 repair wrapper 是局部修補；不能宣稱原始腳本已修正。
- 以最終同一份有雜湊、可驗證來源的安裝包，於獨立 Windows VM 實際跑完整乾淨安裝、有舊版、雙 Node、空格/非 ASCII 路徑、故障復原、取消授權、更新回復與解除安裝；確認既有開發工具不變。
- 真實 Windows 啟動器、DPAPI、登錄、排程、Edge/Chrome、MCP 連線與真正進度列顯示需驗收，包含重新開機及多裝置／工作區隔離。
- CLI／Desktop／Web 單一安裝入口尚未完成；公開版商店及免手填 Tunnel/Key 的連線架構尚未完成。不要把本次 46/46 當成公開版成功。

本次僅完成沙盒候選修正與紀錄，沒有修改使用者電腦、main 的正式程式碼或發行新版本。

## English

The audit used the exact JavaScript payload extracted from the previously delivered OneClick Repair CMD, pinned to source commit `7ba73ecf52ee9d4067eb5ad06295de5dd1d877de`. The original file and candidate hashes above identify the audited artifacts. The original repair suite passed 29/29; 17 additional tests exposed three failures (14 passed, 3 failed). A separate patched candidate passed all 46 tests without skips, using identical tests. The three issues were incomplete native manifest read-back, blind retries of explicitly permanent activation errors, and 21 missing direct browser build inputs in the pinned-source list. Candidate fixes validate native registration/relay and recheck after repair, inspect service state before terminating known permanent retries while retaining reason/checkpoints, and add pinned source hashes. These are Linux tests with real filesystem/loopback/child-process operations and simulated Windows boundaries; the build-input coverage test is static. Not a full Windows installation. External download failed DNS; no Windows runtime, actual Task Scheduler, DPAPI, official Tunnel, native Edge registration, or reboot was exercised locally.

Existing five green main workflows at 7d9e99d include Windows policy/parser tests and actual Chromium fixture integration (links above); they do not certify the separate candidate or final Setup.exe. Preserve the red/green logs and candidate diff from the conversation evidence archive. No user action, release, or production-script change was performed in this audit. Integrate and test the exact final package on controlled Windows VMs, including clean/upgrade/repair/rollback/uninstall, reboot and authorized live MCP/browser acceptance. The unified installer, store publication and connected Web architecture remain unfinished. **Do not publish based on sandbox pass counts alone.**
