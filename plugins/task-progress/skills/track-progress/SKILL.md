---
name: track-progress
description: Report verified milestones for multi-step work; prefer native plans and avoid redundant progress calls.
---

# Task progress

- Simple questions: no extra reports. Use native plans when available. Timers/rendering run outside the model.
- Local Codex: Eco = native plan only; Balanced = add known counts to the existing plan at milestones; Detailed = optional local reporter for meaningful verified counts. Avoid duplicate plan and reporter calls.
- Paired web panel: follow the selected mode. Eco = no reporting calls. Balanced (default) = milestone transitions; Detailed = verified count/status changes. Start a fresh turn with sequence 0 and initial tasks. Use `patch: true` with changed titles only; increment sequence, retain titles, finish with ended/interrupted (empty patch retains tasks). Replace full list only to remove/reorder tasks. Do not send sensitive labels or reveal pairing keys.
- Keep unknown counts unknown, never infer completion. Combine simultaneous changes; avoid extra standalone calls. Only use inline snapshots when explicitly requested. Report unfinished work truthfully.
