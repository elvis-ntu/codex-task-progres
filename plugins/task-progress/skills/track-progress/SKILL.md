---
name: track-progress
description: Track multi-step work when the user asks for a progress bar, live milestones, or countable progress during a task. Use the native plan or concise progress updates in the current conversation.
---

# Track task progress

1. Start with a short list of verifiable milestones for the current request. Mark the first active. Attach a `done/total` count when the work units are known and individually verifiable. Use `0/1` for an indivisible milestone with a known completion check. Leave the count blank while the total is being discovered.
2. When a count changes meaningfully or a milestone finishes, update the current plan and activate the next milestone in the same update. Keep the previous milestones and their statuses visible in the plan. Record completed units only after observing the result, and mark the milestone complete after its verification. If the scope changes, use the revised denominator on the next update.
3. In the CLI, or when the host provides a native plan without graphical cards, call `update_plan` if available. Send the full list, keep the task order, and put a known unit count at the end of the active step in ` [done/total]` form, such as `Run checks [2/5]`. Continue any progress reporting already required by the workspace.
4. In a ChatGPT conversation with the `show_task_progress` tool and support for inline MCP cards, use that tool to display the current snapshot at each meaningful checkpoint. Send the ordered milestone list, units that have been verified, and seconds only when measured. Use `language: "zh-TW"` for Traditional Chinese, and `status: "ended"` or `"interrupted"` on the final checkpoint as appropriate.
5. When neither display route is available, use visible progress messages if the conversation can display them while work runs. Use one line per meaningful checkpoint with the completed milestone count and the active milestone and its known units. When all fractions are known, average the milestone percentages using `100` for completed, `0` for pending, and `floor(100 × done / total)` capped at `99` for active work. Round the average to a whole percent, then use `floor(percent / 10)` filled `█` characters and `░` for the rest of the ten-character bar. Omit the bar and percentage if an active milestone has an unknown total. If the host only displays a final response, include the latest milestone status in that response.
6. After verification, mark the completed milestones and report any unfinished work in the final response. Start a fresh plan for a new request and retain context for a follow-up on the same work. Use the user's language for visible labels.

Example with 1 of 4 milestones completed and 2 of 5 checks in the active milestone:

`進度 ███░░░░░░░ 35% · 1/4 項完成 · 驗證測試 2/5`
