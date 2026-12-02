# Web extension — developer reference

[Installation and usage](web-persistent-progress.en.md) · English · [繁體中文](web-development.md)

This page is for maintainers. Users should start with the installation guide.

## Architecture and trust boundaries

- `live-server.mjs`: one Node relay exposes Streamable HTTP MCP at `/mcp` and a bearer-protected snapshot reader at `/progress-state`; binds to loopback by default. The relay stores hashed channel identifiers and progress in memory, up to 128 channels and 24 hours after the last report. Restarting clears the snapshots.
- `live-state.mjs`: validates unique turn IDs, sequence order, task titles, state and verified counts. The first report has sequence 0 and running status. Later reports increment the sequence; `patch=true` merges by title, while false/omitted replaces the list. End with ended/interrupted; an empty patch preserves the final rows.
- `web-extension/pairing.mjs`: browser-local global defaults and a private seed; HMAC-SHA-256 derives a channel per conversation. Explicit bindings/opt-outs override global defaults. The seed is not sent to the relay. Switching the origin rotates the seed.
- `web-extension/background.mjs`: validates the sender, resolves its binding, and polls the configured relay without asking the model. The content script observes the composer and visible controls; it does not read chat history, cookies, or intercept site network requests.
- `web-extension/dock.mjs`: finds a safe composer container (including an ID-less semantic ProseMirror editor), mounts in the normal layout flow, and remounts after host changes. If uncertain, it does not insert an overlay.
- `web-extension/turn-lifecycle.mjs`: observes recognized sends and busy controls, retires stale snapshots, and resets local observation. An unobserved very short turn may end after a grace period rather than yield exact model timing.
- `composer-progress.mjs` / CSS: preserves row identity and aligned columns. An unknown active total uses an indeterminate track; when totals are unavailable, the aggregate is labeled as completed-task ratio, not workload percentage. A disconnected or finished turn stops activity animation.
- Windows installer / supervisor: current-user scheduled task targeting a compiled GUI-subsystem launcher, encrypted DPAPI runtime credential, owned child processes, bounded retry delays (5–120 s), and separate liveness/readiness checks. Custom 16/32px progress icons show readiness (green) or waiting (amber); the launcher creates its PowerShell child with CreateNoWindow and retains job ownership. The tray cannot authenticate a ChatGPT MCP session. The runtime key is passed only to the Tunnel child.

Treat writer channels as private. Do not publish raw task labels or credentials. The development relay is not a production multi-tenant service; do not expose it unprotected.

### New conversations: one-time setup (v0.3.6)

Enable and **save** global auto-pairing once in the extension. Select your reporting mode; for automatic preparation while typing, explicitly opt in to visible draft attachment. New regular chats can prepare an independent channel before the conversation URL is assigned. Send the visible reporting setup together with your normal first request; you do not need to send a separate setup message. The extension never submits a message, selects a host tool, or silently changes existing text without this opt-in. If the tool is not available, the draft cannot be prepared in time, or the new thread cannot be safely confirmed, the local timer is the fallback. On navigation, the extension verifies only its own exact pairing marker in the newest just-sent user message; it does not retain that message or scan chat history. Temporary and unsupported routes are excluded. Existing explicit overrides still take precedence. Real ChatGPT first-turn behavior requires browser acceptance testing.

## Release notes

| Version | Change |
| --- | --- |
| 0.3.6 | Provisional new-chat binding, confirmed send marker, opt-in visible draft attachment and explicit global diagnostics; real-browser acceptance pending |
| 0.3.5 | Always-visible running tracks, fixed metric columns, meaningful fallback aggregate, responsive narrow layout, preserved animations |
| 0.3.4 | Clear retired progress on a recognized new send; suppress late stale snapshots across reloads |
| 0.3.3 | Restore semantic composer detection and remounting; integrate global pairing; add sanitized diagnostics |
| 0.3.0 | One-time global settings, automatic isolated pairing, visible draft preparation and Windows login manager |
| 0.2.0 | Initial paired Chrome/Edge progress panel on the main branch |

## Verification

Run from the main branch:
```bash
npm ci
npm test
npm run benchmark:progress
npm run build:web-extension
```
Optional local browser fixture: install Python Playwright and Chromium, then run `python composer-render.browser.py`; set `COMPOSER_TEST_CHROME` if using an existing executable. For the local Codex preview with Node Playwright, run `node composer-progress.browser.mjs`. Windows tests: `powershell.exe -NoProfile -File windows/Test-Live.ps1` in the installed checkout.

Recorded evidence: v0.3.3 displayed an actual completed three-task MCP turn in one user's ChatGPT web account. v0.3.4 focused lifecycle and mounting tests were exercised with synthetic hosts; the full integration test upload failed, so the repository does not contain that complete fixture. v0.3.5 local Chromium rendering checks passed 14/14 and focused Node regression checks passed 19/19. These are earlier recorded results, not a fresh full-suite result for the current documentation commit. Physical Windows reboot, watchdog recovery, new conversation behavior and v0.3.5 actual Edge UI still require acceptance.

## Acceptance checklist

Confirm the visible panel and live writes together; a successful MCP response alone is insufficient. Test real send via button and Enter, IME/Shift+Enter, simple turns, new conversation, report isolation, scrolling, responsive widths, editor recreation, delayed snapshots, final retention, temporary disconnect, login startup and supervisor recovery. Record host/browser version and commit. ChatGPT Work and native desktop UI must be validated separately.

[Token efficiency](token-efficiency.en.md) · [Reporting setup](../REPORTING.md) · [Repository history](https://github.com/elvis-ntu/codex-task-progres/commits/main/)
