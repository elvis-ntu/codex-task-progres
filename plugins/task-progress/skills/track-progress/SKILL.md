---
name: track-progress
description: Track multi-step work when the user asks for a progress bar, live milestones, or countable progress during a task. Use the native plan or concise progress updates in the current conversation.
---

# Track task progress

1. Start with a short list of verifiable milestones for the current request. Mark the first active. Attach a `done/total` count when the work units are known and individually verifiable. Use `0/1` for an indivisible milestone with a known completion check. Leave the count blank while the total is being discovered.
2. When a count changes meaningfully or a milestone finishes, update the current plan and activate the next milestone in the same update. Keep the previous milestones and their statuses visible in the plan. Record completed units only after observing the result, and mark the milestone complete after its verification. If the scope changes, use the revised denominator on the next update.
3. In local Codex, use the native plan when available and follow the workspace's reporter instructions for exact counts. Send the full ordered list to `update_plan` and put a known count at the end of the active step, such as `Run checks [2/5]`. The CLI footer and desktop native task list update independently of the chat message list.
4. When the user has explicitly paired a browser composer panel and `report_task_progress` is available, prefer it instead of inline cards: use the paired channel, a fresh turnId and sequence 0 with an empty running task list at the beginning of every request. Report the full ordered task list with increasing sequence numbers after verified milestones; finish with `ended` or `interrupted`. Do not expose the channel in ordinary text or infer counts. If no pairing exists, continue with the existing native plan.
5. Use `show_task_progress` when the user requests an inline snapshot and the conversation supports MCP cards. Send the ordered milestones, verified units, and measured durations. Use `language: "zh-TW"` for Traditional Chinese, with `status: "ended"` or `"interrupted"` on the final checkpoint as appropriate.
6. For other surfaces without a native progress display, use concise text checkpoints when the user asks to see progress. State the completed milestone count and the active milestone's verified units. If all fractions are known, use `100` for completed milestones, `0` for pending ones, and `floor(100 × done / total)` capped at `99` for the active milestones. Round the average to the nearest integer and cap it at `99` until every milestone is complete. Omit the percentage and bar when an active total is unknown. If the host only displays a final response, include the last milestone status there.
7. After verification, mark the completed milestones and report any unfinished work in the final response. Start a fresh plan for a new request and retain context for a follow-up on the same work. Use the user's language for visible labels.

Example with 1 of 4 milestones completed and 2 of 5 checks in the active milestone:

`進度 ███░░░░░░░ 35% · 1/4 項完成 · 驗證測試 2/5`
