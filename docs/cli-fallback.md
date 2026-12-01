# CLI task progress without native plan / CLI 原生計畫缺失時的備援

**v0.3.1 · English / 繁體中文**

## Failure observed / 實機問題

On Codex 0.172.0 on Windows, after repairing a malformed TOML setting, the custom footer showed elapsed time and retained it after the turn, but not tasks. The hosted card tool had reported tasks separately. A subsequent user test reported that native update_plan was unavailable. The old parser only consumed native plans and explicit shell reports.

Windows Codex 0.172.0 修正 TOML 語法後已顯示常駐計時，結束亦保留時間，但沒有任務。雲端卡片工具的回報留在對話中；後續工作階段回報無原生 update_plan。舊版僅讀原生計畫及明確本機 shell 回報。

## Fix / 修復

- Reuse the registered local statusline MCP server; it now advertises set_tasks. The tool validates input and returns OK; Codex records the successful completion in its own thread rollout. The existing footer worker reads it. No extra server, thread-ID guessing, or floating window.
- Begin with reset=true and task list; later send changed rows by stable title. Prefer existing native plan when available; do not duplicate reports. Compatible successful show_task_progress events can populate an otherwise empty source. Never parse chat prose or treat rejected calls as progress.
- Eco remains passive. Balanced uses native plan or local set_tasks at major milestones. Detailed can report verified counts using the same tool or the existing shell reporter. Unknown totals remain unknown.
- 原本的本機 Statusline MCP 新增 set_tasks，驗證參數後僅回覆 OK，由 Codex 寫入成功呼叫紀錄，Footer worker 從目前對話讀取。不另啟服務、不猜對話 ID、不開浮動視窗。
- 首次 reset=true 並附清單，後續依相同標題只回報變動。優先沿用原生計畫，不重複回報。相容的成功 show_task_progress 事件亦可作備援，不能蓋掉原生計畫或明確本機回報。不解析對話文字、不接受失敗呼叫。
- Eco 維持被動；Balanced 在主要里程碑用原生計畫或本機 set_tasks；Detailed 用同一工具或既有 shell reporter 回報已驗證計數。未知總量不猜測。

## Upgrade and zero-model check / 更新與零模型測試

For a clean existing checkout, close Codex, update the checkout, run the CLI tests and restart Codex from a normal (non-administrator) terminal. Keep the registered MCP server path and existing provider selection. Replace the old progress line in the user's AGENTS.md, using the instructions in [REPORTING.md](../REPORTING.md). The existing configured provider must point to the updated checkout. Do not blindly replace config.toml or use a stale duplicate hosted skill.

對於乾淨的既有工作目錄，先關閉 Codex、更新專案，執行 CLI 測試，再從一般權限終端重新開啟 Codex。保留原本 MCP 註冊路徑和已選取的 Provider，並依 [REPORTING.md](../REPORTING.md#繁體中文) 替換使用者 AGENTS.md 的舊進度指引。確認已註冊的 Provider 指向更新後的工作目錄，不覆蓋整份 config.toml，不重複選用舊雲端 Skill。

```powershell
# Run from the updated repository root / 在更新後的專案根目錄執行
node --test progress.test.mjs cli-fallback.test.mjs
```

Tests require only Node, use synthetic rollout records matching the published Codex 0.172.0 protocol, and exercise real MCP stdio initialization, discovery and resource reads. They do not use the model or real session history. Baseline failed with Working 0s instead of task counts; the two original regression cases and additional unknown-total/native-precedence coverage pass, as do the nine existing CLI tests (12 total in the isolated Node 22 environment).

只需要 Node。測試採用符合 Codex 0.172.0 公開協定的合成 rollout，實際啟動 MCP stdio、初始化、探索工具及讀取 Footer 資源，不呼叫模型、不使用真實會話紀錄。舊版重現只有 Working 0s 的錯誤；修正後原本兩項回歸案例、未知計數與來源優先權測試及九項既有 CLI 測試共 12 項通過（隔離 Node 22 環境）。

## Remaining acceptance / 尚待驗收

Real Windows Codex tool exposure, the exact user's rollout serialization, visual scroll behavior and automatic reporting with actual model instructions are not yet verified. A passing local test is not real-host acceptance. Verify on the next ordinary multi-step task rather than spending model quota on simulated progress. The footer remains below the input; the host still controls available rows. Inline tool-call history may remain visible in the transcript, but is not the progress panel.

實際 Windows Codex 是否向模型提供本機工具、使用者真實 rollout 格式、視覺捲動及模型自動回報仍待驗收。測試通過不等於真實宿主驗收。下一次正常多步驟工作再觀察，不必另花 AI 額度模擬進度。Footer 仍在輸入框下方，宿主控制列數；對話可能保留正常工具呼叫紀錄，但並非進度面板。

Reference: [Codex 0.172.0 rollout policy](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/rollout/src/policy.rs), [MCP invocation and completion protocol](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/protocol/src/protocol.rs).
