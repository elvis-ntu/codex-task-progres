# Install Task Progress for ChatGPT web

[← Product overview](../README.md) · English · [繁體中文](web-persistent-progress.md)

Keep a live progress panel immediately above the ChatGPT message box in Chrome or Edge. See what is finished, what is running, and how long work has taken without adding progress cards to your chat.

**Version:** browser extension v0.3.5 (preview). **Source:** `main`. This is an unpacked browser extension, not an official ChatGPT feature or a Chrome Web Store listing.

## 1. Choose your setup

| Setup | What you get | What you need |
| --- | --- | --- |
| Eco | A local activity timer; no task list or invented percentage | Chrome/Edge + extension |
| Balanced (recommended) | Task list, milestone updates, aligned progress bars, timers and final result | Extension + live relay + ChatGPT MCP with write access |
| Detailed | The same panel with more frequent verified count updates | Same as Balanced |

Windows users can install automatic login startup and supervision for the live relay and Secure MCP Tunnel. Other systems can run a relay manually or use a secured deployment. No additional AI API inference key is needed to draw the panel; the Tunnel runtime key is a separate credential.

## 2. Install the browser extension

Install Git and [Node.js](https://nodejs.org/) 20.12 or later. Keep the downloaded folder in a permanent location.

```powershell
git clone --branch main https://github.com/elvis-ntu/codex-task-progres.git task-progress-live
cd task-progress-live
npm run build:web-extension
```

Alternatively, [download the v0.3.5 preview source ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip), extract it, open a terminal there and run the build command.

1. Open `edge://extensions` or `chrome://extensions` in the browser address bar.
2. Turn on Developer mode for unpacked extensions (only if your browser policy allows it).
3. Select **Load unpacked** and choose the generated `dist/web-extension` folder, not the repository root.
4. Pin Task Progress to the toolbar, then refresh ChatGPT.

For **Eco only**, open the extension, choose Eco, enable global auto-pairing and save global settings. No relay or MCP setup is required. Stop any previously enabled reporting instructions and deselect the reporting plugin if you no longer want reports. You can skip sections 3–5.

## 3. Connect the live service (Balanced / Detailed)

The browser reads the local relay at `http://127.0.0.1:8789`; ChatGPT's cloud service writes progress to the same relay via MCP (Model Context Protocol). They must reach the same running Node process. ChatGPT cannot connect directly to your computer's localhost.

### Option A — Windows automatic login startup (recommended for a Windows PC)

**Before installing:** make sure your account/workspace permits custom MCP write tools. OpenAI Platform tunnel access and ChatGPT workspace access are separate permissions. In [OpenAI's Secure MCP Tunnel guide](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels), follow the steps to create or select a tunnel in the correct Platform organization, obtain its `tunnel_id` and a runtime API key with permission to use the tunnel, and download the Windows `tunnel-client.exe` from the [official releases](https://github.com/openai/tunnel-client/releases/latest). Use the official guide if the Platform menus change. The initial Windows setup was exercised with client v0.0.21; check compatibility before using a different version.

Stop any old manually launched relay and tunnel processes from their own terminals before starting the manager. Do not terminate unrelated Node processes.

```powershell
# Run from the permanent task-progress-live checkout.
.\Install-AutoStart.cmd
```

The installer installs missing Node dependencies and prompts for the executable path if it cannot find the client, your existing Tunnel ID, and your runtime API key (hidden input). The key is encrypted with Windows DPAPI for your Windows user and is not written into Git. Do not paste it into ChatGPT. The manager starts the relay and tunnel, registers a current-user login task, and provides a tray menu for restarting services and diagnostics.

```powershell
.\Check-Connection.ps1
```

Look for `Relay: True`, `TunnelHealth: True`, `TunnelReady: True`, and `AutoStart: True`. Startup may take several seconds. `McpSession: Not verified; test in ChatGPT` is expected: this command cannot prove the cloud session works.

**Silent startup & connection status**

<table>
<tr><th>Background startup</th><th>Custom system tray icons</th></tr>
<tr>
<td align="center" valign="middle"><a href="product/silent-startup.webp"><img src="product/silent-startup.webp" alt="Illustration of a Windows desktop with only the Task Progress tray icon visible" width="295"></a></td>
<td align="center" valign="middle"><a href="product/tray-states.en.webp"><img src="product/tray-states.en.webp" alt="Green: connected, Relay and Tunnel ready. Amber: waiting for connection, starting up or connection issue." width="470"></a></td>
</tr>
</table>

The login task uses a GUI launcher designed to avoid opening a console. The custom tray icon indicates local service readiness: green means the Relay and Tunnel are ready; amber means starting, waiting or a connection issue. Right-click the icon for connection diagnostics and service controls. This is a design illustration, not a recorded Windows reboot test; the icon does not represent AI task completion or prove the ChatGPT MCP session is connected.

### Option B — Run your own secured relay

From the same preview checkout, run:

```bash
npm ci
npm run live
```

The default listener is `127.0.0.1:8789`. Keep it running. Use an authorized Secure MCP Tunnel pointing to `http://127.0.0.1:8789/mcp` or an appropriately authenticated/rate-limited HTTPS deployment. Follow the [official tunnel setup](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) for your OS. Do not expose this unauthenticated development relay directly to the internet. If the browser reads a remote relay rather than localhost, it also needs authorized access to that same process's `/progress-state` endpoint. The Windows login manager is not a macOS/Linux service manager.

## 4. Add Task Progress Live to ChatGPT

Do this on ChatGPT web. According to [OpenAI's custom MCP connection guide](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt), full custom MCP write support is available to Business and Enterprise/Edu workspaces subject to permissions; account eligibility and workspace approval matter. Read-only MCP access is not sufficient for live reporting.

1. Open **Plugins**, choose **+**, then **Add custom MCP server** (or your workspace's supported custom-app setup).
2. Name the plugin **Task Progress Live**. Choose **Tunnel** and your tunnel ID for Option A, or enter your secured HTTPS `/mcp` endpoint for Option B. Configure authentication as required by your deployment.
3. Review the connection and risk warning, create the plugin, and install or obtain workspace approval if required.
4. Check the discovered tools include `report_task_progress`. If you see only `show_task_progress`, that is the separate snapshot-card server, not the live relay.
5. Open a conversation and select the plugin with `@` when making a request that needs progress. Follow any action confirmations. App selection and approval are controlled by ChatGPT; the extension cannot enable a plugin for you.

See the [official connection instructions](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) for permissions, legacy menus and tool refresh.

## 5. Pair once, then use the panel

In the extension's toolbar popup:

1. Enable **Automatically pair conversations without individual settings**.
2. Choose **Balanced** (or Detailed) and use the relay origin `http://127.0.0.1:8789` for the local setup; do not append `/mcp`.
3. Optionally enable preparation of reporting instructions. Click **Save global settings** and grant access to the service.
4. Open a regular ChatGPT conversation with an existing conversation ID. If it has an old explicit pairing, either keep it or choose **Use global settings for this conversation**. Changing the binding can require a new instruction.
5. Review and send the prepared reporting instruction once in that conversation, with the plugin available. If the draft is not prepared, use the panel's prepare button or copy the instruction from the popup.

Your browser remembers global settings and derives an independent channel per conversation. Ordinary restarts do not require creating a new pairing. A regular new conversation can prepare a provisional channel before an ID exists; an exceptionally fast first send may still miss setup. The extension never sends a message for you. Enable the MCP plugin again when the host requires it.

**Try it:** ask ChatGPT to inspect a small project, make a checklist of three verifiable steps, then carry out those steps. Observe the initial list, milestone updates and final state above the message box.

### New conversations: automatic setup and idle protection (v0.3.7)

Enable global auto-pairing, automatic preparation, and opt in to visible attachment while typing; save once. A regular new chat prepares an isolated channel locally, then attaches the visible setup to actual plain-text input on typing, paste or IME completion. No separate setup message is required. Existing consent is preserved; the extension never submits, intercepts sends, or selects the host tool. The local timer remains the fallback if the tool is unavailable or preparation is too late. Temporary chats and unsupported routes are excluded.

**Idle protection:** When the host stop control remains absent for 2.5 seconds while the relay still reports running, the panel freezes the last confirmed snapshot and displays Interrupted, without inventing task completion. A late terminal report is still accepted. This depends on host DOM observations; real Edge/Chrome first-turn and cancellation acceptance remain pending.

**Limit:** This removes manual copying, not the visible setup text; ChatGPT may still require the MCP plugin to be available or selected.

## 6. Use it every day

| Panel state | Meaning |
| --- | --- |
| Green bar and check mark | Task reported complete |
| Moving amber segment | Running task without a verified total; no numeric estimate |
| Numeric bar | Verified done/total progress |
| `50% tasks` | Two of four tasks completed, not half the total workload |
| No report / activity only | The model has not reported tasks; a timer can still reflect observed host activity |
| Connection lost | Last known data; not a live result |

On sending a new message, the previous task list and timer reset. Typing a draft does not reset them. The last completed turn remains visible until a new send. A simple question in Balanced should not need progress tool calls.

## 7. Update or remove

To update an existing clean Git checkout:

```powershell
git pull --ff-only
npm run build:web-extension
```

Reload the **same** extension in the browser's extensions page, then refresh ChatGPT. Check the version in the popup. Keep your existing extension ID and settings; removing it can erase stored pairings. For this launcher upgrade, rerun `.\Install-AutoStart.cmd` once to replace the existing scheduled task (credentials retained). The new GUI launcher starts without a console; the tray has a custom progress glyph with a green ready dot or amber waiting dot. For later relay-only updates, use the tray's **Restart managed services**, or stop and restart a manually running relay. If only the extension changed, the service need not restart.

| Windows manager action | Command from the checkout |
| --- | --- |
| Start | `.\Start-Live.ps1` |
| Stop | `.\Stop-Live.ps1` |
| Inspect | `.\Check-Connection.ps1` |
| Replace runtime credentials | `.\Install-AutoStart.ps1 -Reconfigure` |
| Remove login startup | `.\Uninstall-AutoStart.ps1` |
| Also remove saved credentials | `.\Uninstall-AutoStart.ps1 -RemoveCredentials` |

Disable/remove the browser extension separately if you want to stop showing the panel. Use ChatGPT's plugin settings to disconnect the custom MCP plugin when no longer needed.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| Open extension to pair | Save global settings and use the matching conversation instruction |
| Relay or Tunnel check is false | Check the tray and its log folder; confirm your client path, permissions and credentials, then restart managed services |
| `Session terminated` | Verify local health and readiness; refresh/reconnect the ChatGPT MCP connection and test an actual call |
| MCP reports OK but no panel | Refresh the page; in the extension use **Refresh diagnostics** / copy sanitized diagnostics, and inspect mount/visibility and relay response |
| No milestones but the timer works | Enable the correct plugin for the request and send the reporting instruction; the assistant may not report simple questions |
| PC is asleep or off | The local relay cannot serve reports; keep it running or deploy a secured always-on service |

## Privacy and compatibility

The browser inspects the composer and visible controls, not chat history or cookies. The relay retains minimal channel state in memory for up to 24 hours after the last report; restarting clears progress. Pairing codes are private write/read capabilities, not account passwords. Avoid sensitive task titles. Windows credentials are saved locally; browser storage is specific to your browser profile. Removing a pairing is not revocation of an already shared code.

This preview has demonstrated live MCP-to-panel rendering in a real ChatGPT web conversation with v0.3.3; v0.3.5's alignment and active bars were verified in local Chromium fixtures. Final v0.3.5 real-browser acceptance, reboot/watchdog acceptance and every ChatGPT layout are not guaranteed. This extension is not a native Windows ChatGPT composer plugin.

[Developer reference and verification](web-development.en.md) · [Reporting modes and benchmark](token-efficiency.en.md)
