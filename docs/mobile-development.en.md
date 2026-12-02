# Mobile relay — developer reference

[User installation guide](mobile-progress.en.md) · English · [繁體中文](mobile-development.md)

The mobile interface uses the same live relay as the desktop browser extension. Open a private progress page in Safari, or explicitly open one live card in a ChatGPT host that supports MCP Apps. Subsequent reports update that viewer; the assistant does not need to create another card at every milestone.

This is an iPhone-oriented implementation, with physical-device acceptance still required. It does not install a bar above the native ChatGPT iPhone composer. The host controls where an inline card appears and whether fullscreen is available. OpenAI also notes that a PiP request on mobile may be presented as fullscreen. [OpenAI UI guidelines](https://developers.openai.com/plugins/concepts/ui-guidelines) · [Display-mode reference](https://developers.openai.com/plugins/reference#request-another-presentation-mode)

## Choose how to view progress

| Surface | Setup | How progress arrives |
| --- | --- | --- |
| Safari on iPhone | Open the deployed `/mobile` page; create a pairing or open a private view link | The page reads the same relay through `/progress-view`. No browser extension is required. |
| ChatGPT conversation | Connect the upgraded MCP service on the web, then explicitly request the live card in a supported conversation | `open_task_progress` opens the card once. The card polls the app-only `read_task_progress` tool through the MCP Apps bridge. |
| Existing Chrome/Edge extension | Keep the existing pairing and reporting instruction | The existing `report_task_progress` and `/progress-state` interfaces remain compatible. See [persistent web progress](web-persistent-progress.en.md). |

The Safari viewer is an independent page. You can switch between it and ChatGPT. For a reusable viewing shortcut, choose **Copy read-only link**, open that link in Safari, and add that page to the Home Screen using Safari's Share menu. Owner setup is stored only in the current tab's session and is not transferred to a separate Home Screen app. Adding a Home Screen icon does not add offline progress, background execution, or push notifications. [Apple's Home Screen instructions](https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/ios)

## 1. Run the upgraded relay

Use a machine or service that can keep a Node process running. From the repository checkout, install the locked dependencies and configure the externally reachable HTTPS origin.

### macOS or Linux shell

```bash
# Install the versions recorded in package-lock.json.
npm ci

# Replace YOUR_HOST with your own HTTPS reverse-proxy or tunnel hostname.
# Use the origin only: no /mcp or /mobile suffix.
export PUBLIC_ORIGIN=https://YOUR_HOST

# A proxy on the same machine can forward to this loopback listener.
export HOST=127.0.0.1
export PORT=8789
npm run live
```

### Windows PowerShell

```powershell
# Install the versions recorded in package-lock.json.
npm ci

# Replace YOUR_HOST with your own externally reachable HTTPS hostname.
$env:PUBLIC_ORIGIN = 'https://YOUR_HOST'
$env:HOST = '127.0.0.1'
$env:PORT = '8789'
npm run live
```

`PUBLIC_ORIGIN` tells the server which public origin to use for viewer links. The server does not infer it from an incoming `Host` header. Setting this variable does not deploy the service or create a tunnel. The commands run the process in the foreground; configure your hosting service or process supervisor to keep it running after you disconnect.

Forward the public HTTPS origin to this **same Node process**, including `/mcp`, `/mobile`, the page's assets, and `/progress-view`. Forward `/progress-state` too if the desktop extension uses that service. If a container or hosting platform requires `HOST=0.0.0.0`, set it in that deployment and put the service behind its HTTPS ingress. Keep deployment access controls and request limits appropriate for a personal relay.

The current store lives in one process. Restarting it clears progress. Multiple independent replicas do not share state, so deploying this unchanged as an independently scaled or short-lived serverless function is not a durable progress service. [Relay implementation](../live-server.mjs) · [State implementation](../live-state.mjs)

On iPhone, open `https://YOUR_HOST/mobile`. `127.0.0.1` or `localhost` on the phone refers to the phone, not the computer running Node. A tunnel that reaches `/mcp` but does not expose the mobile page and its API is insufficient for the Safari viewer.

## 2. Connect the MCP service on the web

Connect `https://YOUR_HOST/mcp` using the current ChatGPT custom MCP/plugin connection flow. Use the account and workspace that you will use on iPhone. The connection must target the live relay, not the separate snapshot-card server started by `npm run card`.

After upgrading an existing deployment, restart the relay and refresh or rescan the connection's tool metadata. Confirm that the service advertises:

| Tool | Intended caller | Purpose |
| --- | --- | --- |
| `report_task_progress` | Assistant | Write verified milestones using the existing pairing channel. |
| `open_task_progress` | Assistant, when explicitly requested | Read the paired channel and open one live card. |
| `read_task_progress` | The card only | Read through a view token; its `visibility: ["app"]` keeps it out of the assistant's tool list. |

It is normal for the app-only reader not to appear as an assistant-callable tool. If you only see `show_task_progress`, you connected the snapshot-card service instead of the live relay.

OpenAI's custom MCP setup documentation currently directs connection creation to the web. Its mobile Work guide says connected plugins can be used on phones. These are different operations: completing web setup does not establish that every custom UI is available on every mobile account or host version. If the live card is unavailable, use the Safari viewer with the same progress channel. [Custom MCP connections](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) · [Working on your phone](https://developers.openai.com/training/walkthroughs/working-on-your-phone)

## 3. Pair a conversation from your iPhone

1. Open the deployed `/mobile` page in Safari.
2. Tap **Create mobile pairing**. The page generates a random 32-byte writer channel locally; this is a progress capability, not a ChatGPT account password.
3. Under **Pairing and reporting**, choose **Balanced · major milestones** for the initial plan, major milestones, and the final update. Choose **Detailed · verified changes** when useful changes in verified counts need more frequent reports.
4. Tap **Copy pairing instruction** and paste the generated instruction once into the intended ChatGPT conversation. Select the connected Task Progress Live plugin in that conversation.
5. Ask for a small task with three verifiable steps. Keep the Safari progress page available, or explicitly ask ChatGPT to open the live progress card for that pairing.

An existing desktop pairing can continue to use its current reporting instruction. To connect that pairing on your phone, expand **Use an existing pairing**, paste its original 64-character channel into **Pairing code**, and tap **Connect this pairing**. A read-only view token is not a writer pairing code. Each conversation should use its own channel. Reusing one channel across unrelated conversations lets the newest turn replace the previous display.

Changing the frequency updates the generated instruction locally. Copy and paste the updated instruction into ChatGPT for the assistant to follow the new mode. If automatic clipboard access is unavailable, the page displays selectable text for manual copying.

Owner setup uses `sessionStorage`: it normally survives a reload in the same tab, but closing that tab or losing its browser session may require pairing again. Restore the original channel from the instruction already pasted into your own conversation using **Use an existing pairing**, or retain only read access through the private view link. If browser storage is unavailable, the page explains that reloading requires pairing again. **Clear this page's pairing** removes the local owner setup without revoking existing shared capabilities.

Opening a view-only link loads the viewer, not the owner setup. It does not reveal the original writer channel or grant permission to alter that channel's progress.

## Reporting and display behavior

The reporting protocol remains the same:

- Start each new multi-step turn with a unique `turnId`, `sequence: 0`, `status: "running"`, and the initial task list.
- Increase `sequence` for accepted subsequent reports. With `patch: true`, send only changed task rows and preserve their titles.
- Use a full replacement (`patch: false`) when reordering or removing tasks.
- End with `status: "ended"` or `"interrupted"`. An empty patch retains the final task list.

The viewer reads reported evidence. It does not inspect the conversation, infer unreported work, or manufacture a percentage. An active task with an unknown total suppresses the overall percentage. Ending or interrupting a turn does not automatically mark its tasks complete or force 100%.

The final snapshot remains visible. A later turn resets the display when its first report arrives. While the page is hidden, polling pauses; returning to the page triggers a fresh read. A failed read preserves the last snapshot and identifies the connection problem instead of presenting old data as a successful live update. These behaviors do not promise background polling while iOS suspends the page.

The optional live card follows the same rules. It receives the initial `structuredContent.snapshot` and component-only `_meta` containing the view token and viewer URL. It then calls `read_task_progress({viewToken})` through standard `tools/call`, without asking the language model to produce a refresh. Fullscreen is offered only when the host advertises that capability. [MCP Apps bridge](https://developers.openai.com/plugins/build/chatgpt-ui) · [Tool visibility and result metadata](https://developers.openai.com/plugins/reference) · [MCP Apps specification](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx)

## Pairing privacy and retention

The writer channel and view token serve different purposes:

| Capability | Where it is used | What possession permits |
| --- | --- | --- |
| Writer channel | The reporting instruction pasted into ChatGPT and `report_task_progress` | Reporting progress for that paired channel; treat the instruction as private. |
| View token | Card metadata or a `/mobile#view=…` link | Reading that channel's task titles, counts, and state. It cannot modify the original channel. |

The view token is derived with domain-separated SHA-256; it is not the writer channel. A view link is still private because it exposes progress contents to its holder. Its token is carried in the URL fragment, not a query parameter, and the viewer sends it in an authorization header when reading the API. Avoid putting credentials or sensitive personal information into task titles.

The application adds no analytics and does not need ChatGPT cookies or conversation history. The relay keeps minimal progress state in memory, keyed by hashes, for up to 24 hours after the last report; reads do not extend this lifetime. A restart clears that state. Clearing the page's local pairing does not revoke a link or writer capability already shared. To stop using an exposed pairing, create a new channel, update the conversation instruction, and stop reports to the old channel. [State implementation](../live-state.mjs)

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Safari cannot load the page | Verify the public HTTPS hostname and proxy/tunnel route. The phone must use the public hostname, not the Node machine's loopback URL. |
| The page loads but there is no progress | Confirm that an initial report succeeded for this exact pairing. An expired or restarted relay has no saved snapshot. |
| Reports succeed but no card appears | Reporting and rendering are separate. Explicitly request `open_task_progress`, or use `/mobile`; check host UI support and refreshed tool metadata. |
| Only `show_task_progress` is available | The connection targets the separate snapshot-card service. Connect the live relay's `/mcp`. |
| The card cannot refresh | Recheck the MCP connection and app-tool support. The card uses the host bridge, so an ordinary Safari network test alone does not verify this path. |
| A copied view link loads an empty state | Confirm that the link and reports use the same relay and channel, and that the relay has not restarted or expired the state. |
| `Stale sequence` or `Turn retired` | Inspect the latest accepted state. Do not blindly replay an old `sequence: 0`; continue the active turn with a larger sequence, or start a genuinely new turn with a new `turnId`. |
| `McpServerError: Session terminated` | Check the connected service and refresh/reconnect its MCP session through the supported connection flow. Then verify a new call succeeds before claiming recovery. |

The `Session terminated` message was observed when testing the previously connected service. That observation does not identify its root cause and is not evidence that iPhone UI is unsupported. Updating repository files alone does not update or repair a separately running deployment.

If a write times out, its acceptance may be uncertain. Read the current state first where possible. Do not assume the write failed and send an older sequence over a newer accepted result. After a relay restart, begin a new turn with a fresh ID rather than continuing a lost in-memory turn.

## Verification and iPhone acceptance

This revision passed 31 core checks and a WebKit mobile workflow with five subtests (6 checks). Coverage includes real MCP reports, read-only capability isolation, the card bridge, reconnection, visibility events, and narrow layouts. Physical iPhone and native ChatGPT acceptance remain outstanding. See the [verification record](mobile-verification.md) for commands, screenshot provenance, and limits.

```bash
# Check the relay, MCP tools, and state rules without a browser.
npm run test:mobile

# With Playwright and WebKit installed, check the mobile UI and bridge.
MOBILE_TEST_BROWSERS=webkit npm run test:mobile:browser
```

Before treating your deployment as accepted on iPhone:

1. Record the iPhone, iOS version, ChatGPT version, account/workspace, and deployed commit.
2. In Safari, create a pairing and copy the instruction into the intended conversation.
3. Observe a successful initial report, a middle update, and the final snapshot for a three-step task.
4. Switch apps or lock the phone, then return and confirm that the latest state is fetched.
5. Interrupt a task and confirm it remains interrupted without being promoted to complete.
6. Start another turn and confirm the previous result resets only after its new initial report.
7. Open the view-only link on a separate browser session; verify that it exposes no owner/writer controls.
8. Temporarily disconnect the network and confirm the last result is labeled as unavailable or disconnected; restore the connection and confirm recovery.
9. Test the inline card separately. Confirm same-card updates, any supported fullscreen action, and final retention in that exact ChatGPT host.

Safari acceptance and native ChatGPT card acceptance are separate results. Passing a desktop mobile-viewport test does not establish physical iPhone or native-app acceptance.
