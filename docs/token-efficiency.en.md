# Token efficiency

**English** · **[繁體中文](token-efficiency.md)**

Plugin v0.4.0 / browser extension v0.2.0. Timing, rendering, and browser polling do not call the model; keeping the panel visible for longer does not consume model tokens per second. Additional usage comes from model-loaded instructions/tool definitions and model-generated progress reports, not network payload bytes themselves.

## Goals and invariants

Preserve the persistent panel while reusing native plans or delta reporting. Never derive task completion from elapsed time: unknown counts stay unknown, and 100% requires all tracked milestones to be complete. The host determines model calls and subscription usage.

## Modes

| Mode | CLI | Web |
| --- | --- | --- |
| Eco | Native plan plus local timer; remove extra reporting guidance. | Observe host working timer; no remote progress polling or task counts. |
| Balanced | Add verified counts to major milestones in the existing plan; if unavailable, use local `set_tasks` deltas. | Initial plan, major milestone changes, and final report; use deltas. |
| Detailed | Use the optional local reporter when verified subtask counts matter. | Delta reports for meaningful changes to verified counts or task status. |

Balanced is the default when opting in to browser pairing. The extension stores the web mode; local Codex uses guidance in the user's AGENTS.md (see [reporting setup](../REPORTING.md#english)), not a host-enforced mode switch. Eco requires deselecting additional MCP tools/skills and removing extra reporting guidance to avoid their definitions being loaded. This does not remove the normal tokens needed for AI work. Simple questions do not need additional reporting.

## Switching modes and delta protocol

For CLI setup, see [REPORTING.md](../REPORTING.md#english); for the web extension, see [browser setup](web-persistent-progress.en.md). Replace prior reporting instructions when switching modes. Begin each new multi-step turn on its paired channel with a unique `turnId`, `sequence=0`, `status=running` and the initial task list (empty if unknown). Increment the sequence on later reports. Set `patch=true` to send only changed rows, preserving the other tasks and their order by title. To remove or reorder tasks, send the full list with `patch=false` or omit the flag. Finish with `ended` or `interrupted`; an empty patch retains the final tasks. Omit unknown counts rather than estimating a percentage from time. Tool descriptions are shorter, but actual tool availability, call cadence and caching depend on the host and workflow.

## Reproducible payload comparison

Run `npm run benchmark:progress`. The deterministic workload has 10 tasks with five verified units each. The script verifies 10/10 completed, 100%, and an ended turn for each reporting strategy except Eco, which emits no reports.

| Strategy | Reports | Compact JSON argument bytes | Reduction vs legacy |
| --- | ---: | ---: | ---: |
| Legacy full snapshots | 53 | 49,029 | — |
| Detailed deltas | 52 | 13,866 | 71.7% |
| Balanced deltas | 12 | 4,222 | 91.4% |
| Eco | 0 | 0 | No reports |

Detailed uses nearly the same reporting cadence as legacy; Balanced also intentionally reduces update frequency, so the temporal resolution is not the same. The measurement excludes model tokenization, tool schemas/results, repeated context, and caching. **These percentages measure compact JSON payload reduction, not AI-token savings, bills, or subscription allowance.** For optional tokenizer experiments, run `node scripts/progress-payload-benchmark.mjs --json` and tokenize each synthetic request separately rather than the entire combined output.

## Measure real Codex token usage (A/B)

1. Start two fresh local Codex conversations with the same model, reasoning effort, project snapshot and prompt. In A, turn off extra reporting tools and instructions; in B, choose a reporting mode. Keep other tools identical.
2. Complete the same task and locate each corresponding rollout JSONL in `CODEX_HOME/sessions`. Do not upload logs containing conversations.
3. Run `node scripts/compare-codex-usage.mjs <off.jsonl> <on.jsonl>` locally. It reads the last compatible cumulative `token_count.info.total_token_usage` event, reports input, cached input, output, reasoning output and total, and fails explicitly when no compatible event exists. Cached and reasoning counts can overlap other totals; do not add them again.
4. Repeat at least three times, alternating order and checking equal task completion quality and workload. Record caching and observed report counts. A single stochastic run cannot establish causality.

## Verification status

PR #2 reported seven passing core/mode tests and a synthetic-counter smoke test of the comparator. The deterministic benchmark and comparison script are implemented; real model A/B results, subscription usage, full integration tests, and official ChatGPT web/desktop acceptance remain unverified. Run `npm test` and `npm run benchmark:progress` in a suitable local environment before treating a release as validated.

CLI fallback / CLI 備援：see [cli-fallback.md](cli-fallback.md). The synthetic Web payload benchmark does not measure this CLI fallback's token usage.

### Combined statusline (v0.4.0)

The new host-metadata rendering adds no model call; it uses the host snapshot and bounded local Git lookups. Reporting policies and the web benchmark are unchanged. The v0.4.0 Node suite recorded 26 passing tests, including 16 CLI cases, with synthetic host snapshots; real model-token A/B measurements and Windows combined-footer visual acceptance remain separate. See [combined statusline](combined-statusline.md).
