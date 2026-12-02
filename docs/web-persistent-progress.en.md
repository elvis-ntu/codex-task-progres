# Persistent web task progress (experimental)

**English** · **[繁體中文](web-persistent-progress.md)**

**Target:** one panel immediately above the composer in the official ChatGPT web window, outside the scrolling message history. This opt-in Chrome/Edge Manifest V3 extension is not a new native ChatGPT plugin mounting point. Real account UI acceptance is still required. The official Windows desktop app does not support installing this browser extension; native integration is tracked in [openai/codex #64925](https://github.com/openai/codex/issues/64925). The CLI retains its native footer below the prompt.

## Architecture

`report_task_progress` MCP → latest snapshot protected by a pairing capability (one Node service) → extension background polling → update the same composer-adjacent DOM component.

- Begin each multi-step turn with a unique `turnId`, sequence 0, running status and an initial list (empty if unknown). Subsequent reports use increasing sequence numbers. With `patch=true`, only changed tasks are merged by title; with false or omitted, the full list replaces the old plan. Retired turns and stale sequences cannot overwrite the current turn.
- Server timing starts when it receives the first report. The extension may observe a visible host stop control before the first report to show a timer; it does not infer task counts. Ending or interrupting a reported turn stops its clock and retains its tasks; a new turn resets the state. Pairing capabilities isolate conversations. Unknown active-task counts show an indeterminate activity track and fall back to an explicitly labeled completed-task ratio, not an estimated workload percentage. Before any task list, a running turn shows indeterminate activity only; 100% requires every tracked task to be complete.
- The extension identifies a visible `#prompt-textarea` or ID-less semantic ProseMirror editor, a safe composer container with controls, and the stop control. It does not read chat history, intercept network traffic, read cookies or inject scripts into the page's JavaScript execution environment. Host DOM changes require re-testing selectors.
- The panel is inserted before the detected composer container in normal layout flow, not a fixed overlay or separate progress window. Anchoring depends on the real host composer dock and is not yet accepted there. The toolbar popup provides one-time global defaults and explicit per-conversation overrides.

## Installation and upgrade (Windows PowerShell)

1. The Windows Live development branch provides `Install-AutoStart.cmd` for one-time current-user login startup, DPAPI-encrypted credentials and tray supervision. A functioning installation does not need credential re-entry. Eco needs neither relay nor MCP.
2. Run `npm run build:web-extension`. At `edge://extensions` or `chrome://extensions`, enable developer mode and load unpacked `dist/web-extension`. To update a clean checkout, run `git pull --ff-only`, rebuild, reload the extension at the same path and refresh ChatGPT. Do not load duplicate panels or bypass managed-browser policy.
3. Balanced/Detailed require a relay that ChatGPT can call. With an existing Windows Tunnel, keep that tunnel and let the browser poll the same relay at `http://127.0.0.1:8789`. With a user-managed HTTPS service, protect the service layer, rate-limit it, and route both MCP and `/progress-state` to the same process. Never expose the unprotected development relay.
4. Confirm the account already has a Task Progress Live MCP tool named `report_task_progress`. The extension cannot install or select account tools or repair a terminated remote MCP session.
5. Open the Task Progress toolbar popup. Enable global auto-pairing, choose Balanced, enter the service origin without `/mcp`, optionally enable automatic draft preparation, then save global settings and grant service access once. A browser-local secret derives a stable independent channel for each conversation. Changing the service origin rotates the secret. Explicit legacy bindings and opt-outs take precedence; use the current-conversation global-settings button to migrate. Ordinary browser and Windows restarts preserve settings.
6. A new conversation must first have a supported URL ID. When automatic preparation is enabled, the relay responds, the composer is empty and the document is focused, the extension prepares a visible reporting draft once. It never overwrites existing text or submits anything. Review and send the instruction, optionally with your next task, while the MCP tool is available. If preparation fails, use the panel's Prepare reporting instruction button or the popup's copy action. Prepared is not sent or accepted; only an actual report proves reporting. The first message before a new conversation has an ID is not guaranteed to report.
7. After login, check the local services using `Check-Connection.ps1` and test a multi-milestone turn. Verify per-conversation isolation, polling recovery after a relay interruption, final snapshot retention, persistent pairing after reboot, nonempty composer safety, and actual MCP reports. Record Chat and Work separately; only supported regular conversation URLs are handled.

## Reporting modes

| Mode | Behavior |
| --- | --- |
| Eco | Browser-local observed timer only; no remote polling, task list, or percentage. Stop previous reporting and deselect additional MCP tools to avoid their schema overhead. |
| Balanced | Initial plan, major milestone changes, and final report; deltas after initialization. |
| Detailed | Meaningful changes in verified counts or task state; combine simultaneous changes and send deltas. |

To end a reported turn without changing tasks, send `patch=true`, `tasks=[]` with the appropriate ended/interrupted status. Use a full replacement to reorder or remove rows. Mode instructions guide model behavior; they cannot force the host to call a reporting tool. Eco's extension does not poll the remote relay, but a loaded tool may still add model overhead. The web has no public native task-plan event source available to this implementation, so Eco never guesses tasks. See [Token efficiency](token-efficiency.en.md).

## Privacy and known limits

Manual pairings use a random browser-generated capability. Automatic pairings derive a per-conversation capability with HMAC-SHA-256 from a browser-local private seed and the conversation ID. The seed is not transmitted to the relay or page. The capability is not an account credential; the user reviews and sends the visible instruction containing it for the reporting tool. The server stores only its hash and minimum state in memory: at most 128 channels, expiring after 24 hours without a report; restarting the process clears state. Avoid sensitive task titles. Removing pairing only removes the local connection; it does not revoke a shared capability. Re-pairing with a new capability stops reading the old channel. This is a personal self-hosted prototype, not a production multi-tenant service.

There is no native desktop composer API for this component. Browser-extension or self-owned preview tests are not evidence of official desktop acceptance. Actual host DOM compatibility, MCP write permissions and automatic model reporting still need real-account verification. On relay connection failure the panel labels the last report as disconnected rather than claiming live progress.

## Verification

Run `npm test`, `npm run benchmark:progress`, and `npm run build:web-extension`. With Playwright and Chromium installed, `node composer-progress.browser.mjs` tests the self-owned preview. The core tests reported in PR #2 do not establish real browser/MCP integration. Real UI acceptance must include history scrolling, multiple window widths, composer recreation, thread switching, interruption, final snapshot retention, and reset on a new turn.

### v0.3.3: integrate auto-pairing and composer compatibility

The v0.3.0 Windows auto-start branch was based on an older main and missed the ID-less ProseMirror compatibility fix in `web-composer-persistent-v032`. MCP reports could succeed while no panel appeared. v0.3.3 integrates the semantic composer detector, automatic pairing, remounting and draft preparation. The old selector fails the existing synthetic DOM fixture; the new focused mounting and pairing tests passed 10/10. Real account rendering remains unverified. Rebuild and reload the same extension and refresh ChatGPT without removing existing pairings. If the panel remains absent, refresh and copy the sanitized diagnostics from the toolbar popup: relay HTTP status, snapshot counts, composer detection, mounting and visibility. A successful MCP response alone is not UI acceptance.

### v0.3.4: reset when a new message is sent

A recognized send action (send button, Enter or form submission, with semantic stop-control changes as a fallback) immediately clears the previous turn's tasks, percentage and timer. Draft typing, Shift+Enter and IME confirmation do not reset. Before a fresh MCP report only observed time is shown; a short unreported turn never restores the prior completion bar. Bounded retired turn IDs are retained locally to suppress stale snapshots after reload, without storing prompt text, task titles or API keys. If a very short turn has no observable stop control, a short grace period leads to an unreported state rather than claiming an exact model runtime. Reload the same extension; no re-pairing is needed. Synthetic host tests are not real Edge acceptance.

### v0.3.5: persistent activity and aligned columns

Unknown active-task counts use a moving amber activity indicator, never an invented numeric percentage. The overall track falls back to the verified completed-task ratio, explicitly labeled, while retaining the existing mean of reported task percentages when known. Fixed metric columns align all bars; a narrow panel switches to two-line rows. Polling preserves task nodes and their animation; ending or disconnecting stops activity animation. The local Chromium fixture went from 3/14 to 14/14 passing rendering checks. With Python Playwright and Chromium installed, run `python composer-render.browser.py` (optionally set `COMPOSER_TEST_CHROME` to the browser executable). This fixture never connects to ChatGPT; actual Edge account rendering still requires acceptance.
