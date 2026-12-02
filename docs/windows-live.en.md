# Windows Task Progress Live

**English** · **[繁體中文](windows-live.md)**

The Windows launcher keeps the local Task Progress Live relay and the OpenAI Secure MCP Tunnel Client running during your Windows sign-in session. The tray icon manages that connection. The floating Codex progress panel and CLI footer have their own setup.

## Install and connect

1. Use Windows 10 or 11, Windows PowerShell 5.1, and Node.js 20.12 or later with npm on `PATH`. Clone or extract the repository to a folder you intend to keep. Use your ordinary Windows account. The tasks run as that user with limited privileges, including on battery power.
2. In OpenAI Platform, obtain the ID of the Secure MCP Tunnel associated with the intended ChatGPT workspace and a restricted **runtime API key** with Tunnels Read and Use. Stop any existing manually launched relay on port 8789 and any other runtime for this same tunnel before switching over. [OpenAI Secure MCP Tunnel setup](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels)
3. Double-click **Install-AutoStart.cmd**. Enter the tunnel ID and paste the restricted runtime key at the masked prompt. The installer runs `npm ci`, registers the tasks, and starts the watchdog. It uses a compatible installed Tunnel Client when available and otherwise downloads the pinned official Windows runtime for x64 or ARM64 and verifies its SHA-256. [Official Tunnel Client releases](https://github.com/openai/tunnel-client/releases)
4. Open **Task Progress Live** in the notification area, including the hidden-icons menu. Use **Connection diagnostics** to check the relay, tunnel readiness, and whether a control-plane poll succeeded recently. The relay binds `127.0.0.1:8789` and the Tunnel Client forwards to `http://127.0.0.1:8789/mcp`. Both the relay and the tunnel health listener stay on loopback.
5. In ChatGPT, add or open the custom MCP plugin under **Plugins → Add custom MCP server → Connection: Tunnel**, select the same tunnel, and apply your workspace's authentication settings. In the intended conversation, enable the plugin and make a small test call to `report_task_progress` on its paired channel. Confirm the tool actually returns `OK`. [Connect a custom MCP server](https://developers.openai.com/api/docs/guides/custom-mcp-server)

The Secure MCP Tunnel connects the MCP tool to ChatGPT. The optional Chrome/Edge panel fetches `/progress-state` separately. When you use that panel, give it an independently reachable relay origin following its pairing guide. On the same machine, the panel supports the loopback relay. [Browser panel and pairing](web-persistent-progress.en.md)

## Manage the connection

| Tray menu | PowerShell equivalent | Effect |
| --- | --- | --- |
| Start at sign-in | `./Start-Live.ps1 -AutoStart` or `./Start-Live.ps1 -NoAutoStart` | Changes the login trigger. The current runtime keeps its existing state. |
| Reconnect relay and tunnel | `./Start-Live.ps1 -Reconnect` | Stops and starts both managed processes. The relay's in-memory progress resets. |
| Connection diagnostics | `./Check-Connection.ps1` or `./Check-Connection.ps1 -AsJson` | Reports watchdog, relay, tunnel readiness, polling, and ChatGPT session status. |
| Stop relay and tunnel | `./Stop-Live.ps1` | Stops both processes for this sign-in. A manual start or the next enabled login trigger starts them again. The tray stays available. |
| Open logs | `Invoke-Item "$env:LOCALAPPDATA\CodexTaskProgressLive"` | Opens the folder containing the rotating `watchdog.log`. |
| Exit tray | | Closes the icon while supervision continues. Run `./Start-Live.ps1` to reopen it. |

Run the commands in Windows PowerShell 5.1 from the installed checkout. Where script execution policy requires it, use the same process-scoped invocation as the launcher, for example `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Check-Connection.ps1`. Follow managed Windows policy.

The watchdog restarts an exited or persistently unhealthy child with its own exponential backoff, capped at 60 seconds. The tunnel starts after the relay passes its health check. The Tunnel Client handles control-plane network retries. After a clean upgrade with `git pull --ff-only`, rerun the installer to refresh dependencies and restart the processes. For a custom binary or relay port, use `./Install-AutoStart.ps1 -TunnelClientPath 'C:\path\to\tunnel-client.exe' -RelayPort 8790`. To rotate the key, use `./Install-AutoStart.ps1 -RuntimeApiKey (Read-Host 'Restricted Tunnel runtime API key' -AsSecureString)`.

## Read diagnostics and recover from Session terminated

- **Relay Healthy** means the watchdog's own Node process answered `GET /healthz`. If it waits for restart repeatedly, inspect the exit code in the log and check for a listener already on the relay port.
- **Tunnel Ready** means Tunnel Client answered `/healthz` and `/readyz`. **Recent successful poll** comes from a recent success in `/health/control-plane`. If there are poll failures or HTTP 401/403, check outbound HTTPS, the tunnel association and the restricted runtime key's permissions.
- **ChatGPTSession Unverified** means only a real tool call in your intended conversation can verify that session. If ChatGPT says **Session terminated**, reconnect from the tray if the relay or tunnel is down. In ChatGPT, re-enable or reconnect the custom MCP plugin and make a fresh tool call. If the conversation still uses a terminated session, open a new conversation, enable the plugin and pair the progress channel again as needed. An interrupted call may need to be repeated. [Secure MCP Tunnel troubleshooting](https://github.com/openai/tunnel-client/blob/main/docs/troubleshooting.md)

## Uninstall

Run `./Uninstall-AutoStart.ps1` from Windows PowerShell 5.1. It stops the two scheduled tasks, unregisters them for the current user, and removes local configuration, stored credentials and transient status. It retains watchdog logs for troubleshooting, the downloaded runtime cache and the checkout. The OpenAI Platform tunnel, runtime key and ChatGPT plugin are managed in their respective settings.

The masked key is encrypted using Windows DPAPI for the installing Windows user. The watchdog passes the decrypted value only in the Tunnel Client's process environment. The scheduled tasks, process command line and watchdog logs contain no plaintext key. Reinstall and enter the key again when moving to another Windows user or machine.

## Acceptance

- Automated checks are `npm test` (including the live relay), and `powershell.exe -NoProfile -File .\windows\live\Live-Recovery.test.ps1` for independent backoff, grace periods and recovery. The existing Windows floating panel test is `Panel-Placement.test.ps1`.
- On an actual Windows machine, install as a standard user. Sign out and back in, then confirm one watchdog, one relay, one Tunnel Client and one tray icon. Turn off **Start at sign-in** and check that the next login does not start the tasks. Verify manual start, then re-enable sign-in startup.
- With no important turn in progress, terminate the managed relay and tunnel separately. Confirm each restarts, using `watchdog.log` and diagnostics. Disconnect and restore the internet, confirm polling recovers, then test Stop, Reconnect and uninstall. Uninstall should close the tray and remove both tasks and `config.json`.
- In the intended ChatGPT workspace and conversation, make a real `report_task_progress` tool call after login and after a reconnect. Record any session error separately from local and tunnel checks.
