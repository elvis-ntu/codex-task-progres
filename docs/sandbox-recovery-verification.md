# Sandbox recovery verification — 2026-12-03

**Scope:** source from main commit `64b4f1cb4c8a2b0cf186abbd572febb1116b1e5f`, with tested v0.4.9 fixes. Linux sandbox, Node 22.16.0, real headless Chromium 144.0.7559.96. Git blob hashes were checked before editing and for renderer modules. All credentials and identities in the harness are synthetic. No live user state is used.

## Reproduced failures

- Mid-turn process crash: v0.4.8 rejected the next delta with "New turn must begin with sequence 0 and running status" but gave no specific recovery instruction.
- Widget stopped offering after about 60 seconds; v0.4.8 suppressed a new request for the 15-minute ticket lifetime.
- Fast terminal report returned OK even if the initial connect request was missed and no widget offer existed.

Red regressions were observed for each. v0.4.9 returns a missing-baseline-specific RECOVERY_REQUIRED error; stale deltas for other active turns remain rejected. A fresh full plan from the reporter is necessary because task rows are never persisted. Re-offers may occur on subsequent reports after 90 seconds, with old tickets revoked on reissue; terminal reports can ask for linking. No background host invocation is promised.

## Executed checks

```sh
npm run test:recovery
# equivalent dependency-free command (actually executed):
node --test native-recovery-regression.test.mjs native-recovery.test.mjs sandbox-process.test.mjs sandbox-retry.test.mjs
# Python Playwright and Chromium required:
python sandbox-browser.py
```

- Node TAP: 12 tests, 12 passed, 0 failed, final run approximately 4.67 s.
- 50 actual SIGKILL/relaunch cycles of independent Node processes, 100 new task turns, two synthetic conversations, isolated reader capabilities, 1/3 -> 2/3 -> 3/3, 33 -> 66 -> 100 percent. Real native router, encrypted recovery file, progress store, MCP report adapter and local HTTP reader/claim routes; IPC substituted for unavailable hosted MCP transport/SDK.
- Mid-turn restart: explicit recovery request, reporter simulation resends truthful full baseline, HTTP view reaches 66 then 100 percent; unrelated stale delta cannot reset the current live turn.
- Real Chromium: 2 independent browser launches, 16/16 DOM assertions on the actual composer renderer, dock and lifecycle source, using production-store snapshots and a synthetic composer. Counts, visible above-composer placement, disconnect freeze, reattachment, ID-less composer remount, final completion, narrow layout and next-turn reset. PNG captures generated in dist/sandbox-recovery (or CTP_SANDBOX_OUTPUT). This is not a real extension installation or hosted ChatGPT session.

## Unverified / release gate

Network DNS prevents direct GitHub/npm downloads in the sandbox; @modelcontextprotocol/sdk, zod and esbuild were not installed. The entire npm test suite including SDK transport, Windows DPAPI, Secure MCP Tunnel, actual Windows reboot, browser-extension service worker persistence, actual ChatGPT MCP selection/invocation and cross-frame bridge, and concurrent real hosted chats are NOT certified by these tests. Do not promote this experimental release as fully accepted. A model must actually follow RECOVERY_REQUIRED or link requests; a local relay cannot compel host tool use. Existing binding TTL and owner/session verification remain unchanged. No credentials or actual task content should be shared.

## 繁體中文摘要

沙盒已實際終止並重新啟動 50 次 Node 程序，驗證 100 個新工作回合，以及兩個獨立讀取端的隔離；12 項 Node 測試、16 項 Chromium 畫面斷言全部通過。原版的中途重啟、握手重試及首次握手未被執行時的結束回報缺陷皆先重現再修正。沙盒不具備真實 Windows／Edge／ChatGPT 宿主環境，不能據此宣稱實機重開機已通過。工作快照仍不寫入磁碟，工作中途重啟時須由回報端重送完整可信清單。
