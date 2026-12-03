# Native Session pairing — preview on main (extension v0.4.14 / relay v0.4.10-experimental)

The implementation is now consolidated into main. Native Session remains opt-in and experimental; the legacy reporting mode is retained. The goal is no per-chat setup text, no channel key in a user message, and reliable conversation isolation. One real Edge fresh-window/fresh-chat test succeeded on 2026-12-02. Parallel chats, cancellation, repeated turns and other hosts still require acceptance.

## Design

1. When ChatGPT actually loads the experimental private MCP, the server instructions describe coarse progress reporting. The reporter can omit `channel`; the server uses the host's anonymous subject/session/organization metadata only to correlate calls. Legacy explicit channels still work.
2. On the first unlinked report, the model is asked to call `connect_task_progress` once. A small MCP App connection indicator (not a progress card) receives a short-lived correlation ticket in UI metadata. It offers that ticket to the ChatGPT top frame. This last cross-frame bridge is **experimental**, not a documented ChatGPT extension API.
3. The extension validates the ticket's source after a regular conversation URL exists, including the observed nested connector-sandbox layout added in v0.4.4, and guards against stale routes. These host DOM checks are not independent proof of conversation identity. It claims the ticket on the private local relay using its separately configured installation key and a browser-derived per-conversation reader capability. Neither credential is put in the chat. Native and legacy reader derivation namespaces differ.
4. The relay permits one session per reader binding, rejects cross-reader replay, and allows an exact retry. It never guesses by timing or selects the newest active conversation.
5. The existing bottom dock displays actual snapshots. The extension distinguishes HTTP errors from an unlinked session and independently checks relay health before a thread exists. The v0.3.7 host-idle protection remains.

## Windows managed installation (once per installation; introduced in v0.4.1)

The prior installer did not configure the native key for its scheduled Relay process. A healthy Relay returning nativeSession: false is not an activated Native Session.

For an existing installation, migrate to main and keep the original checkout and browser extension:
- Update the branch and build the extension, then reload the existing extension without removing it.
- Run Enable-NativeSession.cmd from the installed project directory. Paste the public 32-letter extension ID (from the extension popup or edge://extensions), not a credential.
**Where to find the extension ID (first setup or relocation):** In the Edge profile you actually use for ChatGPT, open `edge://extensions/` (Chrome: `chrome://extensions/`). Enable Developer mode if permitted, find **Task Progress — Composer Panel**, and copy the complete 32 lowercase letters following `ID:` below its description. If the card does not show the ID, open Details. Alternatively, expand Advanced settings in Task Progress and use the Copy extension ID (not a key) button.

![Actual Edge extension card showing the ID below the description](product/edge-extension-id.webp)

*Actual Edge screenshot (v0.4.12). The pictured ID is an example only. Use your own active extension's ID, not the API key, Tunnel ID, or local credential.*

**Relocation / duplicate-install cleanup:** Keep one permanent Git checkout. For ordinary updates, rebuild and Reload the same loaded directory and preserve its extension ID. When deliberately relocating, disable the old extension, load `dist/web-extension` from the new checkout, verify its actual path and ID in Details, then run `Enable-NativeSession.cmd` from the registered Relay checkout with the currently active extension ID. If the Relay checkout also moves, migrate the Windows startup registration first. Relocation may create a different extension ID and storage area; old conversation bindings are not guaranteed to carry over. Verify progress in a fresh conversation, check CLI/desktop references, and back up uncommitted changes before removing the old copy. Preserve the native host and authorization data in `%LOCALAPPDATA%\CodexTaskProgressLive`.

**Acceptance:** Browser permission approval is not proof of saved Native Session settings or a connected progress panel. Return to a real ChatGPT conversation, refresh the page, and open Task Progress from the toolbar to select Balanced or Detailed. Check that `globalSaved`, `globalEnabled`, `native`, and `hasNativeCredential` are true; on a supported existing conversation, verify the composer is mounted and actual task snapshots appear. Diagnostics from the extension settings tab itself may show `unsupported-route` or `content-script-unreachable` because it is not a ChatGPT tab.

- The installer generates and stores a separate random key using Windows DPAPI for the current user, registers an allowlisted Native Messaging host and restarts the existing managed task. It checks nativeSession: true before reporting success. Repeating setup with the same ID retains the key.
- In the extension, click Balanced or Detailed; approve the browser's optional Native Messaging and loopback permissions only if required. The browser obtains the key through the registered host and validates both relay health and key authentication before saving its global Native settings in the selected Balanced or Detailed mode. No credential is printed, copied or added to chat text.
- Refresh the ChatGPT MCP tool definition once. Confirm report_task_progress permits an omitted channel and connect_task_progress exists. Start a fresh conversation with a genuine multi-step request.

Historical v0.4.1 evidence: Windows PowerShell/DPAPI, native host compilation, browser permission and actual ChatGPT end-to-end linking still require Windows/browser acceptance. Five focused Node tests of the browser setup verifier passed; the Windows regression checks are included in windows/Test-Live.ps1 but were not executed in the Linux development environment. A successful local setup is not a successful ChatGPT handshake.

## Advanced manual development configuration (alternative, not required for the managed Windows setup)

Use a dedicated, authorized Secure MCP Tunnel and a loopback relay only. Do not expose this development relay on a public interface; anonymous session metadata is not authentication. Generate a random 32-byte installation key locally (64 lowercase hex characters). Set the relay environment variable `CTP_NATIVE_INSTALL_KEY` to that key, without writing it into Git or ChatGPT messages. With this variable absent, the legacy MCP schema and routes remain the default.

For a development checkout:
```powershell
git fetch origin
git switch main
git pull --ff-only
npm ci
npm test
npm run build:web-extension
```

Use a separate checkout and test extension profile if possible. Enable the experimental relay with the one-time local environment configuration; restart it and refresh the MCP definition in ChatGPT once. Check that the reporter accepts an omitted channel and the connect tool exists. In the experimental extension settings enable global Balanced or Detailed and Native Session, enter the same installation key in its password field, and save. Existing explicit thread overrides still take precedence. Native mode supports Balanced and Detailed on the local loopback relay. Never paste the installation key or any ticket into a conversation.

## Remaining acceptance gate — Native Session still preview

- One real fresh-window/new-chat instance passed on 2026-12-02. Repeat across environments: from a clean regular new chat, enter a real multi-step request without manually attaching anything. Verify that the tool is available, the MCP UI is actually rendered, the iframe claim is accepted, and the dock shows the correct live task list. The user's text must stay unchanged.
- Open two new chats simultaneously, including identical requests, and verify that neither receives the other's tasks; navigate between chats during a pending claim. Verify no claim occurs for temporary or unsupported routes.
- Verify an ordinary simple answer makes no progress calls, and that cancellation, missing final reports, relay restart and reconnect freeze/resume only the correct turn.
- Check the settings diagnostics: health HTTP status, native relay flag, native claim status, relay HTTP status. Do not share raw credentials. Test an old relay (404), wrong local key (401), unlinked native session (200/null), missing tool metadata and actual browser disconnection.
- Refresh the MCP app once after schema changes. Verify whether ordinary new chats load the installed plugin without @ selection in this workspace. OpenAI's documented app-selection controls mean this behavior cannot be guaranteed by the extension.
- Check that the small connection indicator can appear during an active turn, not only after the final answer. If ChatGPT blocks the iframe bridge or does not render the app in time, do not release this design as automatic progress. Do not use prompt injection or network interception to bypass this restriction.

## Historical evidence (initial implementation)

14 focused Node tests passed locally: native routing, private HTTP authorization, MCP adapter with a fake SDK registration boundary, browser claim extraction with fixture frames, and browser client pairing. Real ChatGPT, actual MCP SDK registration, Chromium end-to-end and full repository suite have not been verified. The current environment cannot install the SDK from the network, and Chromium navigation was blocked by administrator policy even for a local fixture. A successful Node test does not prove the host UI bridge works. The earlier local relay outage was a historical development blocker, not the current acceptance state.

References: https://developers.openai.com/plugins/reference ; https://developers.openai.com/plugins/build/mcp-server ; https://developers.openai.com/plugins/build/app-quickstart ; https://developers.openai.com/api/docs/guides/custom-mcp-server .

## 繁體中文

此分支為實驗版，不是正式可發布版本。目標是開啟新對話後直接輸入原始需求，不貼配對文字、不修改草稿、不傳遞通道金鑰，且不同對話的進度完全隔離。實驗方案透過 MCP 原生 Session 識別及一次性關聯握手，首次連線可能會出現小型「連接進度面板」狀態提示；不插入任務進度卡。安裝端須一次性設定獨立本機憑證，使用私人 Tunnel，並更新 MCP 工具定義。宿主是否自動載入工具、是否允許 iframe 握手及是否能在生成中即時呈現，均必須實機驗證。

目前 14 項聚焦 Node 測試通過；完整 SDK、真實 ChatGPT 及 Chromium 端對端測試未完成。環境限制不允許瀏覽器開啟本機 fixture，亦無法下載 SDK。不要把這個分支當作已驗收產品，亦不要為掩蓋問題而手動貼入配對文字。


## Browser diagnostics (extension v0.4.2)

If the native relay health and authenticated snapshot query both return HTTP 200 but the snapshot is null, do not treat this as a network outage. The conversation may not have claimed its native session. The extension now captures a bounded handshake stage and a last-poll record in the browser's extension session storage. The popup reports the relay version, the direct content-script transport error category, and (if direct messaging fails) a tab- and conversation-scoped worker record with its age. No raw error message, installation key, ticket, reader capability, task name, or prompt is included. Records are removed when the tab closes.

The nativeTrace stage distinguishes no-offer, native-not-ready, route-not-ready, iframe validation failures, claim-pending, claim-rejected (with HTTP status where available), claim-unavailable, accepted, and ack-send-failed. Existing iframe and relay authorization checks are unchanged. An old last-poll record is not proof of current connectivity.

This change improves fault localization, not the experimental host bridge itself. Real ChatGPT end-to-end linking remains unverified. Ten focused Node tests passed, including the actual background handler with mocked browser APIs; the live Edge popup and content-script integration still require acceptance. Update and rebuild only the browser extension, reload the existing installation (do not remove it), and refresh the ChatGPT page. The already-running v0.4.2-experimental relay and native installation credential need no changes.


## BODY-level portal compatibility (extension v0.4.3)

The actual Edge diagnostic reported frame-not-assistant with 120 offers and no HTTP claim. The user confirmed two top-level frames under BODY: cdn.platform.openai.com with sandbox=allow-scripts and chatgpt.com without a sandbox attribute. No generated widget-origin attributes were present in that document. The previous assistant-ancestor-only guard rejected the observed layout.

Keep the existing assistant-contained path; add a narrow compatibility path for the two observed first-party outer wrappers and supported sender origins. The exact sender's origin was not captured, so the supported sender variants are fixtures, not an observed fact. The relay's valid unexpired ticket and private installation key are still mandatory. No arbitrary frames, wildcard hosts, channel guessing or prompt injection. Observe frame identities within a document to reject known retained senders from another SPA conversation. This navigation guard is conservative and may reject a legitimate reused sender; it is not independent proof of host conversation identity, and unseen delayed old widgets remain an open risk.

The original focused portal tests failed 2 of 3 on v0.4.2. After the fix, 21 focused Node tests across the bridge, portal fixtures, native client, diagnostic worker, session router and real loopback HTTP routes pass. The actual browser sender origin, full extension integration and real ChatGPT first-turn, navigation, simultaneous chat and stop behavior must still be validated. Do not claim product acceptance based on these tests. The relay remains v0.4.2-experimental; update and rebuild only the extension, reload it without removal, then refresh the ChatGPT page. No reinstall, new key or MCP refresh is required for the browser code change.


## Observed nested connector sandbox (extension v0.4.4)

v0.4.3 continued to reject the actual handshake with frame-not-assistant. The subsequent real Edge message trace showed sender and outer-frame origins with the displayed connector-id-...web-sandbox.oaiusercontent.com prefix/suffix, sandbox tokens allow-scripts allow-same-origin allow-forms, directBody=false and nested=true. The console screenshot truncated the hostname; the fixture uses a synthetic identifier, not the user's connector ID. Full origin equality is checked at runtime, not assumed from the screenshot.

Add a narrowly scoped nested connector path that requires a matching complete HTTPS connector origin, the exact observed sandbox token set, a connected visible frame, no user-message ancestor, and the actual nested source chain. The previous paths and route ownership guard remain unchanged. A matching DOM/origin is only a source check: the authorized loopback relay must still validate the issued claim ticket and installation credential. The new diagnostic codes distinguish origin, frame and sandbox mismatches. This is not an independent guarantee of conversation identity.

Before the fix, four of five focused tests failed on the exact v0.4.3 bridge. Afterward, 26 focused Node tests passed, including the new observed-layout regression, diagnostic whitelist, wrong-origin/flags rejection, retained sender route rejection, and loopback claim plus running/terminal task snapshots. The HTTP integration uses a fixture progress store and test credentials, not the production ChatGPT browser. Actual complete origin equality, visible task rendering, new-conversation pairing and parallel-chat isolation still require real acceptance. Update and rebuild only the extension. Relay stays v0.4.2-experimental.


## Consecutive turn lifecycle (extension v0.4.5)

The user observed a successful native pairing and complete task rows in an existing ChatGPT conversation, followed by a different image-generation request that continued to display the previous turn's 100% completed report. The user also reports that progress is absent in fresh chats and intermittently absent in subsequent turns of an existing chat. These are not equivalent to a failed initial handshake.

A reproducible lifecycle defect: when a terminal report arrives while the host is idle, a prior local send observation can remain open if the host busy control was never observed. The next observed busy edge then resumes that old local observation instead of retiring the old report. Close the local observation when accepting a terminal report while idle. Do not hide valid terminal rows while the same host turn is still active. The next observed new turn retires the previous report, displays a local timer without fabricated tasks if no MCP report arrives, and can accept new task rows without another claim.

The focused regression failed against the original lifecycle implementation (expected running, actual ended). The 14 focused lifecycle and native loopback tests passed after the fix, including a real HTTP relay and progress store with one claimed session, two reported turns, and an intervening unreported turn. This test uses a simulated host busy signal and test MCP session metadata, not a real ChatGPT browser. It proves the isolated lifecycle defect and consecutive-turn behavior under those conditions, not the cause of every reported browser failure.

The remaining blockers are real host send/busy detection (including missed transitions), fresh-chat automatic MCP tool availability, per-turn tool invocation, session identity consistency, and parallel-conversation isolation. No app can create verified task rows for a turn that never reports them. Native pairing and credentials are unchanged, and the relay stays v0.4.2-experimental. Do not present this as end-to-end product acceptance or require reinstallation.


## v0.4.6: product documentation and icons

The user's December 2, 2026 Edge screenshot shows a real fresh window and conversation, a connected link widget, three completed milestones, individual durations and a 100% terminal report (11 seconds on the panel). This is a successful end-to-end acceptance instance after v0.4.5 development; the exact browser build is not visible in that screenshot. Do not generalize it to every turn/account or concurrent-chat isolation.

v0.4.6 leaves the native claim/turn lifecycle and relay v0.4.2-experimental unchanged. Adds transparent rounded 16/32/48/128 PNGs, manifest and build integration, and two five-resolution 32-bit Windows ICOs with readiness badges. Existing Windows supervisor/launcher paths are preserved. Two new icon/build fixture tests passed, and the PNG/ICO bytes were checked against Git blob hashes. Full repository tests, Windows icon loading/launcher compilation and live browser validation of v0.4.6 have not been run in this environment. The preview branch is retained; main remains the legacy implementation.

User-facing setup and troubleshooting: [English FAQ](web-chat-faq.en.md) / [繁體中文 Q&A](web-chat-faq.zh-TW.md).


## v0.4.7: unified main and larger icons

Main now includes the Native Session preview implementation and bilingual README, installation guide and FAQ. The previous experimental branch is preserved as history; use main for future installs and updates. Legacy mode remains available; Native Session is still opt-in and not an official ChatGPT pairing API. The previous development history below/above refers to conditions at those commits, not current branch layout.

The approved browser and tray artwork is enlarged without changing the pairing or task-lifecycle implementation. At 128px, the browser glyph's bright-pixel width increases from 92 to 113px (about 23%); at 64px, the tray glyph increases from 45 to 53px (about 18%, excluding the readiness badge). The icon slots themselves are controlled by the host. Transparent rounded corners and green/amber local readiness indicators remain. All four PNG sizes and both five-size ICO files are retained. Two focused icon/build tests passed against the new assets; actual Windows/Edge rendering, the full repository suite and parallel-chat acceptance have not been rerun here. Relay stays v0.4.2-experimental.


## v0.4.8 relay: restart recovery (2026-12-03)

**Relay v0.4.8-experimental (December 3, 2026):** fixes a reproducible loss of Native Session reader bindings on relay restart. Existing managed Windows installations automatically save authenticated encrypted binding digests under `%LOCALAPPDATA%\CodexTaskProgressLive\native-bindings.v1` using the existing installation key. Update the same checkout and restart managed services while idle. The first successful native handshake after this update creates the recovery file; subsequent restarts can restore an unexpired matching session. New or rotated sessions require a fresh authorized claim, and active bindings or different owners cannot be replaced. No task rows, prompts, raw identifiers or claim tickets are saved. At this historical Relay release, the browser extension was v0.4.7. Focused Node/loopback tests passed; full Windows/Edge reboot acceptance remains pending.

The red regression on original native-session blob `8f5a8c5f9ae280edb64ed7c1c62d541829d510e8` failed with `false !== true` for the first report after recreating the router. The two new test files pass 8/8 on Node 22.16.0, including the real browser client module, local HTTP routes, real progress store (33% → 100%), missed connect call, expired tickets, encryption failure, disk write failure, owner isolation and Windows path selection. This is not a real Windows or hosted ChatGPT integration test. The full SDK suite could not be run in the isolated environment. `node --test native-recovery-regression.test.mjs native-recovery.test.mjs` is also part of `npm test`. The authenticated state file is single-writer, bounded (128 entries and 24-hour inactivity TTL). On a fresh ticket, only a same-owner dormant restored binding may be replaced, preserving the original authorized cold-start flow; the browser source checks still do not independently establish chat identity. A rotated identity cannot silently take an active or other-owner binding. Mid-turn snapshots deliberately do not survive relay restart; the next full sequence-zero report is required. `CTP_NATIVE_STATE_PATH` can opt in to a private, dedicated file in manual non-Windows deployments. `/health` reports `nativeRecovery` without exposing credentials or identities. Do not treat recovery file readiness as proof of browser rendering.


**Relay v0.4.9-experimental (2026-12-03):** additional sandbox-tested recovery fixes. A missing in-memory baseline after a mid-turn relay crash now returns actionable RECOVERY_REQUIRED instructions; the reporter must resend the full verified plan with the same turn ID and sequence zero. Unacknowledged offers permit a new link request on a later report after 90 seconds; a terminal report also requests linking if no offer is active. No task content is saved to disk. Update the existing checkout and restart managed services when idle; refresh the MCP tool definition if needed. At this historical Relay release, the browser extension was v0.4.7. See [sandbox verification](sandbox-recovery-verification.md) for actual test commands and limitations.

**Acceptance:** On December 2 a real new Edge conversation showed 3/3 and 100%. On December 3, v0.4.9 saved a verified binding before reboot; after the reported Windows reboot, all four same-conversation MCP reports returned OK without another connect call. This supports automatic link/report recovery in that environment. The post-reboot panel rendering and a fresh conversation after reboot remain unverified. Native Session remains a preview; the Windows desktop panel is not an official native sidebar. [Windows deployment and recovery evidence](windows-deployment-verification.md).

## v0.4.10 Relay / v0.4.9 extension — Native Detailed cadence

**Switch reporting modes:** In v0.4.12, click Balanced or Detailed directly. The worker saves the selected mode after authorization is verified; no Save button or separate Native checkbox. Eco keeps the existing authorization and shows local timing. An active legacy configuration retains its transport until explicitly changed under Advanced. [Current one-click setup](quick-settings.md).

The browser sends the selected mode only with the verified local reader and installation credentials. An authenticated POST to the existing snapshot route synchronizes cadence; Detailed claims can include the mode. Legacy GET remains read-only. An unknown reader cannot create a binding. Plain OK defaults to Balanced; a running Detailed response gives explicit cadence guidance. The mode is ephemeral on the relay and re-announced on browser polling/claim after restart. The encrypted recovery file schema and reader derivation remain unchanged. A first report before the browser has claimed/synchronized a session may still receive Balanced guidance; subsequent reports follow the current verified preference. No host invocation or exact frequency guarantee is implied.

[Verification](native-mode-verification.md).

**Installed Chromium acceptance:** extension v0.4.10 packages its service-worker module graph under a content-addressed filename; Relay remains v0.4.10-experimental. Both the original v0.4.9 and v0.4.10 candidate passed the real installed-browser scenario when Chrome's extension manager explicitly reloaded the package before reloading the chat page. This is prevention of stale worker code, not proof that stale code was the sole cause of the earlier user's failure. The new browser acceptance suite uses actual popup actions, real Native Messaging (Linux fixture host), production MCP HTTP relay and widget, and a synthetic ChatGPT page. See [browser acceptance evidence](installed-browser-verification.md).

**v0.4.11 settings recovery:** An enabled Native Session with a missing/rejected credential can recover through the previously authorized local host when the original reader identity and permissions remain intact; automatic recovery does not overwrite saved settings. For a disabled local profile, click Balanced or Detailed; an active legacy installation can select Native under Advanced. Per-chat overrides and opt-outs are respected. The panel identifies pairing failures. Relay remains v0.4.10-experimental. [Verification evidence](native-settings-recovery-verification.md).

## v0.4.12 — one-click settings

The toolbar now has four direct mode buttons; no global Save or separate Native checkbox. The worker completes each authorized selection independently of popup lifetime. Missing browser permissions are handled through the official extension options page with an explicit permission gesture; pending consent is bounded and invalidated by later changes. Existing enabled legacy transport and per-chat overrides are not silently replaced. [User guide and verification](quick-settings.md).

## Edge registration and restart maintenance

**Restart managed services only:** From the registered checkout while idle, run `.\Restart-Live.ps1`. It validates the installation, waits for managed services to stop, then verifies the expected Relay on startup. No source update, task re-registration or credential changes. Refresh the ChatGPT tab in Edge afterward.

Use `Check-Connection.ps1 -ExtensionId` with the actual public ID to verify current-user Edge registration. For relocation and the ID screenshot, see [the installation guide](web-persistent-progress.en.md). These checks do not prove the live browser handshake.

## v0.4.13 — approval/resume and verified Detailed counts

**v0.4.13 preview (2026-12-03):** preserves last-confirmed task rows across ambiguous tool-approval pauses and resumes; resumes live progress only on verified task changes, accepts terminal reports, and distinguishes unreported turns from real progress. Detailed now explicitly requests verified `count: { done, total }` at meaningful checkpoints; metric columns accommodate typical percentages and counts. This release updates MCP reporting guidance without changing the schema or Relay protocol version. After updating, reload the existing extension, restart the managed Relay (the updater does this), refresh the Task Progress Live MCP tool definitions, and refresh ChatGPT. No new key, new extension ID, or reinstallation is needed for an intact installation. See [PR #14](https://github.com/elvis-ntu/codex-task-progres/pull/14) and the Web Chat FAQ. The 22 focused Node tests passed again on the candidate; real ChatGPT approval/resume and Detailed counts still require live acceptance. Dot is not supported by this release.

## v0.4.14 — version consistency

**v0.4.14 preview (2026-12-03):** the browser popup reads its actual loaded manifest version instead of a hardcoded label. The Windows tray shows the supervisor package version captured at startup and the live Relay version from its health endpoint. `Check-Connection.ps1` compares the source and built web-package versions; this does not prove which package Edge has loaded. The Relay protocol version remains v0.4.10-experimental. Update the same registered checkout while idle, then Reload the existing extension and refresh ChatGPT. No MCP schema or reporting policy changed in this maintenance update. Focused popup initialization tests passed; Windows and installed-browser acceptance are separate.
