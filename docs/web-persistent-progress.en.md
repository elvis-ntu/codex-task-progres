# Persistent web progress sidebar (experimental)

**English** · **[繁體中文](web-persistent-progress.md)**

Extension v0.3.0 uses the official Chrome/Edge Side Panel API: a browser-owned sidebar in the same window, not a message card, floating window or native ChatGPT mount. It replaces v0.2.0's composer DOM insertion. Real-account acceptance remains required.

## Setup

1. Keep an existing Task Progress Live MCP connection, local `npm run live`, and Secure MCP Tunnel client if used. No new tunnel, API key or plugin registration is needed.
2. Update a clean checkout and run `npm run build:web-extension`. Enable developer mode in `chrome://extensions` or `edge://extensions`, then load unpacked `dist/web-extension` (reload an existing installation). Do not bypass managed-browser policies. Refresh ChatGPT.
3. Open an existing `https://chatgpt.com/c/<id>` conversation and click the Task Progress toolbar icon. The browser opens its native side panel; choose the right-hand side in browser settings if necessary.
4. Choose Balanced and use `http://127.0.0.1:8789` as the relay origin when the browser and tunnel point to the same local Node process. Save and grant the requested local permission. For a secured remote relay enter its HTTPS origin, without /mcp.
5. Copy the pairing instruction into that conversation once and select Task Progress Live's `report_task_progress` tool. Do not draw progress cards in messages. The pairing capability is not an OpenAI API key.

## Data and limits

ChatGPT → existing secured MCP channel → `report_task_progress` → paired snapshot → browser sidebar polls `/progress-state` once a second. Local reading does not require public HTTP exposure. Eco needs no relay; remote deployments need authentication and rate limits. Never expose an unprotected development server.

Balanced reports the initial list, major milestones and the final state; Detailed reports verified count changes as deltas. Start each turn with a new turnId, sequence=0, running; then increment sequence, use patch=true for deltas and an empty final patch for ended/interrupted. Unknown progress remains unknown. The last report persists; navigation clears old thread data immediately; disconnected reports are labeled. Switching modes requires saving and pasting the instruction, which cannot force automatic tool invocation.

The extension observes only a visible stop control for timing, never message text, cookies or network traffic. Web Chat context and quota metrics lack a verified source here; never substitute local Codex metrics. Pairing capabilities are short-lived progress-channel credentials; the server hashes them, expires them after 24h without reports, and clears them on restart. Local unlink does not revoke shared capabilities. Do not report sensitive task names.

## Acceptance

Run `npm test` and `npm run build:web-extension`. Passing tests, self-owned previews and tool success are not live account acceptance. Verify a separate right sidebar, scrolling independence, at least three actually verified milestones, final retention, new-turn reset, thread isolation, Chrome/Edge, narrow widths, refresh, disconnect and Eco. Only existing regular Chat URLs are supported; not all Work routes or the official desktop app.
