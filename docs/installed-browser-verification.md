# Installed Chromium extension acceptance — 2026-12-03

## Scope and release boundary

Extension candidate v0.4.10, Relay unchanged at v0.4.10-experimental. Real Chromium with the production built MV3 extension, actual popup controls, real browser storage, production MCP SDK and loopback HTTP, real widget iframe messaging, actual Native Messaging protocol using an isolated Linux host. A synthetic chat page is served by test routing, and optional nativeMessaging/loopback permissions are pre-granted in a test copy of the manifest. No actual user credentials, prompts, installed Windows services, or live ChatGPT sessions are used. Do not claim Windows/Edge/hosted ChatGPT end-to-end acceptance on this basis.

## Evidence and correction of earlier diagnosis

- [Red run 47041200714](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47041200714) and [instrumented red run 47041386903](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47041386903): old v0.4.7 lost native authorization on Detailed save. After overwriting an extension directory and restarting Chromium without a verified extension reload, stored Detailed + Native=true was observed with worker Native=false, no new POST, and absent task rows. The generic unpaired label was separately reproduced with missing global configuration. These are reproducible cases, not proof of the precise cause on the user's machine.
- [Run 47046203088](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47046203088): Node suite passed 126/126; the runtime.reload test harness failed to observe a new worker for both baseline and candidate. This was not a valid product verdict.
- [Green run 47046445577](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47046445577) at `0c9fb9f1321da932a94a8f4f3347ef2055d8ee49`: using the actual Chromium extension manager Reload control, verifying the loaded version and then refreshing the conversation, baseline v0.4.9 passed 21 named checks, v0.4.10 candidate passed 22, and independent fresh installation passed 14. All 126 Node tests passed. Raw screenshots, bounded HTTP trace, results.json and logs are available in the workflow's installed-extension-evidence artifact. The observed POSTs returned 200; MCP responses requested Detailed cadence; screenshots showed 1/3, 2/3 and 3/3 with 33%, 66%, 100%. Both browser and Relay process were closed/restarted, and same-conversation restoration did not request a new claim. A separate conversation claimed its own ticket and retained isolated progress.
- Consequently the content-addressed bundled worker is a deployment hardening measure, not a demonstrated necessary correction for the original v0.4.9 failure once explicit reload is performed. The actual user's screenshot lacks sufficient diagnostics to prove the root cause.
- The new CI gate also covers direct v0.4.9 -> v0.4.10 with already-valid authorization, without any Connect/Save operation during the upgrade. Check its recorded verdict separately.


## Final release gate — PR #11

[Run 47046900620](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47046900620) passed on the exact PR head `dc9321fd6030c68bf90a868ed0d54930f8ebee3a`. Four installed Chromium scenarios passed **74 named checks** (baseline 21, candidate upgrade 22, fresh candidate 14, direct v0.4.9 upgrade 17). The direct scenario proved the unchanged extension ID and valid Detailed authorization, no Connect or Save during upgrade, no new claim request, actual Detailed responses, and visible 1/3, 2/3, 3/3. The Node suite passed **126/126**. PR Windows deployment and native reporting regressions passed ([deployment](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47046993102), [native mode](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47046993205)). PR #11 merged at `dd93b6477f03caa8249f7941f76250505e17f4e7`. The artifact `installed-extension-evidence` contains the raw screenshots and bounded traces. The redundant PR browser run was still in progress at merge; the same head had already passed the strict push browser gate. These are installed-Chromium fixture results, not an actual Windows/Edge/hosted ChatGPT guarantee.

**繁體中文：** 最終實際 Chromium 環境共通過 74 項具名檢查，完整 Node 126/126，Windows 部署與 Native 回歸通過。直接 v0.4.9 → v0.4.10 升級不重新連線、不重存設定，仍保留 ID 與原有授權並顯示 33%、66%、100%。PR #11 已合併。真實 Windows／Edge／ChatGPT 宿主仍不在此測試範圍。

## Deployment

Use the existing installed Git checkout; build and update the **directory the browser already loaded**, preserving extension ID and storage. The browser's Details page gives its actual path. If it differs from the checkout's dist/web-extension, synchronize the complete built package to that existing directory (back up first). Do not remove/reinstall the extension or copy credentials. Click Reload in the browser extension manager and verify the displayed version before refreshing ChatGPT. A browser restart alone does not guarantee that an unpacked package was reloaded. A previously valid Native Session configuration is intended to survive the update. Only an old configuration that actually lost authorization requires the explicit one-time Connect local Native Session action; missing consent cannot be safely inferred. No cross-conversation reassignment or key reset is introduced.

## Regression command

Run `npm ci`, `npm run build:web-extension` and the installed browser acceptance workflow. For the Python harness, Playwright Chromium and the pinned baseline build directory are required; see the workflow for exact setup. Fresh and candidate upgrade plus direct-upgrade checks are release gates; the baseline is a diagnostic comparison. The Node suite is run independently of the browser verdict. A CI pass is not a guarantee of actual hosted ChatGPT tool invocation, Windows DPAPI/native host operation, Windows reboot, or current Edge DOM/permissions.

## 繁體中文摘要

真正的 Chromium 擴充套件測試已取得原版 21 項、候選版 22 項、全新安裝 14 項檢查通過的原始紀錄，Node 126/126 通過。實際操作管理頁 Reload 並確認載入新版後才重新整理對話。工作列、1/3→2/3→3/3、33%→66%→100%、模式切換、瀏覽器與 Relay 重啟、兩個對話隔離均有證據。原版也通過，因此雜湊 worker 是預防性補強，不能宣稱使用者電腦的唯一根因已確認。新增直接從 v0.4.9 升級、不重連且保留原授權的驗收案例，結果另行記錄。實驗仍使用合成 ChatGPT 頁面、Linux 主機與預先授權的測試 manifest，非真實 Windows/Edge/ChatGPT 端對端驗收。
