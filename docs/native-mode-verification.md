# Native Detailed mode — regression and recovery

## Problem observed on 2026-12-03

The user selected and saved Detailed in the browser extension. The composer panel showed only a running timer/activity indicator, without task rows or counts. The old popup and pairing implementation disabled native mode when the selected cadence was not Balanced, removed the stored installation key from the global setting, and derived a legacy reader rather than the already verified native reader. An isolated Linux fixture reproduced the loss; the committed Windows red test run below reproduced the exact HTTP symptom using the original implementation. The screenshot confirms missing rows, not the complete set of host-side causes.

## Fix

- Extension v0.4.9 + Relay v0.4.10-experimental. Mode selection and explicit global save no longer alter native authorization or channel derivation across Balanced/Detailed. Eco retains authorization but returns no native reader to the page.
- An older saved Detailed setting which lost the native flag and key needs one explicit local-host reconnect. It preserves the selected Detailed mode and existing local seed. No key is printed or pasted. Per-chat overrides remain respected.
- Authenticated POST to the native snapshot endpoint synchronizes cadence for an existing verified reader. Detailed claim includes the preference. Malformed mode or unauthorized origin/key fails closed; unknown readers cannot create a binding. Plain legacy GET remains read-only. Older relay fallback is Balanced-only; Detailed shows a version error.
- The MCP report response tells the reporter to use meaningful verified subitem/status updates in Detailed. Plain OK remains Balanced. No invented counts or extra progress-only work. Mode is re-announced after restart, not written into the encrypted recovery file. The mode may be unknown until the browser has claimed or polled the session, and the host still controls tool invocation.
- Actual UI selection is applied on Save; no automatic save or arbitrary prompt insertion was added.

## Red / green evidence

Red: [Windows Actions run 47039005175](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47039005175), exact old production code plus new tests at `a754b150d1321a993d0355ef9ded7083081521fe`: 0/9 passed, including "Detailed discarded the native opt-in" and "switch to Detailed lost verified task rows."

Green: [Windows Actions run 47039149026](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47039149026), fix commit `940c41e0cb9d9f5daa101aad47b67c942dd83452`. Windows CI completed successfully: **9/9 new tests and 39/39 existing tests passed**, zero failures; the existing process stress test explicitly verified 50 independent process restarts and 100 new turns with no wrong-reader results. The test uses real Node HTTP handlers, browser request module, progress store, session router, recovery implementation and MCP report adapter; Chromium extension installation and hosted ChatGPT rendering are not part of this test.

Final release gate: [Windows Actions run 47039355355](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47039355355) tested PR #10 head `c3ca4f68e89b3a155d5ef8a880bb3140e37afa79`. All **125/125 full project tests** passed, including browser extension build and the new regression tests. The separate 9/9 and 39/39 runs also passed. PR #10 merged at `95f51cb36972a7a5c6ae26dae76eaff1cca9bdf6`. Hosted ChatGPT and the actual installed browser are not covered by this acceptance gate.

Run locally:
```sh
node --test native-mode.test.mjs
npm run test:recovery
```

## 繁體中文摘要

舊版儲存 Detailed 時切回舊配對機制，造成已驗證的 Native Session 讀取通道失效。新版不再因模式切換而移除授權。若舊版已遺失 Native Session 設定，只需使用原本本機 Native Messaging 宿主恢復一次；不輸入金鑰、不重裝。完成更新後選 Detailed、保留 Native Session 勾選並儲存。正式瀏覽器、ChatGPT 宿主工具呼叫以及畫面驗收仍需區分於本機 HTTP 整合測試。
