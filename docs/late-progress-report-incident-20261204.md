# Late progress report and missing terminal report incident (2026-12-04)

## Evidence / 實際證據

Home PC showed Interrupted, 0/3, 1m22s after an assistant response. Conversation trace shows sequence 0 accepted, sequence 1 with first milestone complete accepted, but no terminal report was sent. The work was not actually all completed. Browser state must not invent completion. The user's screenshot does not establish whether sequence 1 reached the browser poll.

實際回報紀錄證實助手漏送終態；其中一項完成更新已獲 MCP 接受，畫面卻仍為 0/3。檢查出另一個可獨立重現的缺陷：host Stop 控制項消失後，idleReport 凍結初始資料，且 locallyInterrupted 忽略 host 閒置時的同輪真實任務變更。未取得該次實機瀏覽器 poll 紀錄，不能證明這就是該次畫面的唯一原因。

## Fix / 修正

- Accept genuine same-turn task/count changes even when the host busy signal is absent; refresh the idle grace baseline on changed tasks, not clock-only polls.
- Keep retired turns and explicit terminal states immutable.
- Distinguish a locally inferred idle/interruption (final report missing) from explicit MCP interruption. Freeze the last confirmed time when inactive; accept late final snapshots without guessing unfinished rows.
- Agent must send verified milestone patches and an honest ended/interrupted terminal report before final response. The browser cannot force the host to invoke MCP. An unfinished work item is never automatically completed.

## Reproduction / 驗證

Baseline commit b112b9ff3843a0fabe5b96ecb3768c4ab6db89b1. Exact original lifecycle and renderer verified against Git blob hashes 72952d05d284ec58ecee263a66f2c485eb7b6b1a and 826a888448ca9ad78b4041487763357b8301bd16. Local Node v22.16.0:

`node --test web-extension/late-report.test.mjs`

Same nine tests: baseline 3 pass, 6 fail; candidate 9 pass, 0 fail. Cases include 82-second 0/3 freeze, late 1/3 (33% milestone ratio), counted subtasks, true 3/3 terminal, bilingual rendering, stale clocks and retired turns. Renderer tests use actual renderer and a small DOM fixture. Local Chromium loopback page was blocked by administrator policy; no live browser or Windows acceptance claimed. Tests are added to npm test; existing GitHub workflows are separate from real ChatGPT acceptance.

這是進度資料狀態機的局部修正與測試，不代表統一安裝器、正式商店版或公開服務完成。實際 ChatGPT 回報及瀏覽器驗收仍需確認。不要求重新安裝既有開發工具或更換金鑰。
