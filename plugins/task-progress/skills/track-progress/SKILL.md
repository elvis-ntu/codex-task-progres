---
name: track-progress
description: Report verified milestones for multi-step work; prefer native plans and avoid redundant progress calls.
---

# Task progress

- Simple questions: no extra reports. Timers/rendering run outside the model.
- Local Codex CLI: Eco = existing native plan/timer only. Balanced = reuse native `update_plan` when available; otherwise call the local MCP server `task-progress` tool `set_tasks` at major milestones. Detailed = meaningful verified count changes using the same tool or the optional local reporter, not both. Initialize `set_tasks` with `reset:true` and task list, then changed rows only. Use the same titles; mark completion only after verification. If both native and MCP tools are absent, use the installed local shell reporter when available; otherwise timer only. Never use `show_task_progress` for the CLI footer, and never simulate a bar in chat. An explicit request to test progress means real, verifiable work.
- Paired web panel: follow the selected mode. Eco = no reporting calls. Balanced = milestone transitions; Detailed = verified count/status changes. Start a fresh turn with sequence 0 and initial tasks. Use `patch:true` with changed titles only; increment sequence, finish with ended/interrupted (empty patch retains tasks). Replace full list only to remove/reorder tasks. Do not reveal pairing keys or sensitive labels.
- Omit unknown counts; an indivisible verified milestone may use 0/1 then 1/1. Avoid duplicate sources and extra standalone calls. Inline snapshots only when explicitly requested for the chat, not for CLI progress. Report unfinished work truthfully.
