# Persistent web task progress (experimental)

**English** · **[繁體中文](web-persistent-progress.md)**

**Target:** one panel immediately above the composer in the official ChatGPT web window, outside the scrolling message history. v0.3.2 keeps an idle/unpaired panel visible, and reattaches to a recreated composer with the latest snapshot. Sidebar draft PR #6 is not the selected layout. This opt-in Chrome/Edge Manifest V3 extension is not a new native ChatGPT plugin mounting point. Real account UI acceptance is still required. The official Windows desktop app does not support installing this browser extension; native integration is tracked in [openai/codex #64925](https://github.com/openai/codex/issues/64925). The CLI retains its native footer below the prompt.

## Architecture

`report_task_progress` MCP → latest snapshot protected by a pairing capability (one Node service) → extension background polling → update the same composer-adjacent DOM component.

- Begin each multi-step turn with a unique `turnId`, sequence 0, running status and an initial list (empty if unknown). Subsequent reports use increasing sequence numbers. With `patch=true`, only changed tasks are merged by title; with false or omitted, the full list replaces the old plan. Retired turns and stale sequences cannot overwrite the current turn.
- Server timing starts when it receives the first report. The extension may observe a visible host stop control before the first report to show a timer; it does not infer task counts. Ending or interrupting a reported turn stops its clock and retains its tasks; a new turn resets the state. Pairing capabilities isolate conversations. Unknown counts suppress the overall percentage; 100% requires every tracked task to be complete.
- The extension looks for the visible form containing `#prompt-textarea` and the stop control. It does not read chat history, intercept network traffic, read cookies or inject scripts into the page's JavaScript execution environment. Host DOM changes require re-testing selectors.
- The panel is inserted before the form in normal layout flow, not a fixed overlay or separate progress window. Anchoring depends on the real host composer dock and is not yet accepted there. The browser toolbar popup is for setup only.

## Installation and upgrade (Windows PowerShell)

1. From the checkout, run `npm run build:web-extension`. Open `edge://extensions` or `chrome://extensions`, enable developer mode, and load the unpacked extension from `dist/web-extension`. Do not bypass managed-browser policies. For a clean existing main checkout, run `git pull --ff-only` first, rebuild, reload the extension, and refresh ChatGPT.
2. Open an existing `https://chatgpt.com/c/<id>` conversation and click Task Progress in the browser toolbar. To use Eco, select it and save the mode; neither an MCP connection nor a relay is needed. If the conversation previously used a relay, deselect the MCP tool and paste the generated stop-reporting instruction.
3. For Balanced or Detailed, run `npm ci` and `npm run live`. The relay listens on `http://127.0.0.1:8789` by default. Cloud ChatGPT calls require a user-managed, reachable HTTPS reverse proxy or secure tunnel exposing `/mcp`. The extension on the same computer can read `http://127.0.0.1:8789/progress-state` directly; both paths must address the same Node process. Reuse an existing working Secure MCP Tunnel. Production deployment needs service-layer authentication and rate limits. Never expose the unprotected development service directly. Restart the relay after updating.
4. Connect the HTTPS `/mcp` endpoint as a custom MCP service in ChatGPT (account permission required; it writes short-lived progress state). Confirm it provides `report_task_progress`, not merely `show_task_progress`. With plugin upload permissions, `python package-plugin.py --mcp-url <HTTPS>/mcp` can package a connected plugin; packaging does not deploy the relay.
5. Return to the toolbar popup and select Balanced (default when pairing) or Detailed. Enter the same service origin, without `/mcp` (use `http://127.0.0.1:8789` for the local tunnel setup), save the mode and pair, and grant access to that service. Copy the generated instruction into this conversation once. Save and paste the new instruction when switching modes. An existing same-origin pairing can be reused; returning from Eco may create a new capability. Switching to Eco does not revoke previously shared capabilities. The popup and generated instructions currently use Traditional Chinese.
6. Test a turn with at least three verifiable tasks. Observe the timer, scroll to older messages while working, check counts, retention after completion, reset on the next turn, and isolation on thread switching. Record Chat and Work separately. Only existing regular conversation URLs are supported; not all Work routes or Codex Cloud interfaces are supported.

## Reporting modes

| Mode | Behavior |
| --- | --- |
| Eco | Browser-local observed timer only; no remote polling, task list, or percentage. Stop previous reporting and deselect additional MCP tools to avoid their schema overhead. |
| Balanced | Initial plan, major milestone changes, and final report; deltas after initialization. |
| Detailed | Meaningful changes in verified counts or task state; combine simultaneous changes and send deltas. |

To end a reported turn without changing tasks, send `patch=true`, `tasks=[]` with the appropriate ended/interrupted status. Use a full replacement to reorder or remove rows. Mode instructions guide model behavior; they cannot force the host to call a reporting tool. Eco's extension does not poll the remote relay, but a loaded tool may still add model overhead. The web has no public native task-plan event source available to this implementation, so Eco never guesses tasks. See [Token efficiency](token-efficiency.en.md).

## Privacy and known limits

The browser creates and stores a capability for this short-lived progress channel. It is not a ChatGPT account credential. The user pastes it once into the conversation for the reporting tool. The server stores only its hash and minimum state in memory: at most 128 channels, expiring after 24 hours without a report; restarting the process clears state. Avoid sensitive task titles. Removing pairing only removes the local connection; it does not revoke a shared capability. Re-pairing with a new capability stops reading the old channel. This is a personal self-hosted prototype, not a production multi-tenant service.

There is no native desktop composer API for this component. Browser-extension or self-owned preview tests are not evidence of official desktop acceptance. Actual host DOM compatibility, MCP write permissions and automatic model reporting still need real-account verification. On relay connection failure the panel labels the last report as disconnected rather than claiming live progress.

## Verification

Run `npm test`, `npm run benchmark:progress`, and `npm run build:web-extension`. With Playwright and Chromium installed, `node composer-progress.browser.mjs` tests the self-owned preview. The core tests reported in PR #2 do not establish real browser/MCP integration. Real UI acceptance must include history scrolling, multiple window widths, composer recreation, thread switching, interruption, final snapshot retention, and reset on a new turn.

### v0.3.2 mounting compatibility (live acceptance pending)

User-supplied Console output showed one visible ID-less ProseMirror DIV with role=textbox and DIV ancestors; the old fixed #prompt-textarea selector returned no input. The new resolver uses visible semantic editors and compact control-containing ancestors with vertical flow, rejects ambiguous/dialog/message editors, and never guesses opaque class names or an ancestor index. Copy mounting diagnostics in the extension popup returns structural metrics only, not chat text, URLs, or pairing capabilities. Synthetic Node DOM contract tests: old 0/3, new 3/3. Actual geometry and button layout are not captured; live layout acceptance remains pending.
