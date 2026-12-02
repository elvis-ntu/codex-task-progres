# View Task Progress on iPhone

[Product overview](../README.md) · English · [繁體中文](mobile-progress.md)

Check an AI job from your phone instead of staying at the computer. Task Progress offers a responsive Safari page with task states, bars, elapsed time and a private read-only link.

<img src="mobile-progress.en.png" width="380" alt="English mobile progress viewer in a WebKit mobile-sized test">

**Edition:** iPhone-oriented preview, on the `codex/iphone-progress` branch. The image is from a WebKit mobile-sized test, not a physical iPhone. Safari viewing and native ChatGPT card rendering still need separate real-device acceptance.

## What can I use?

| Option | What it does |
| --- | --- |
| **Safari (recommended to try first)** | Open a private live progress page; optionally add its view-only link to the Home Screen |
| **ChatGPT live card** | Open one updating card in a host that supports MCP Apps; the host controls its placement and fullscreen behavior |
| **Desktop browser** | The same relay keeps the compatible reporting and snapshot interfaces for a paired extension |

No native iOS app or input-box extension is required or provided. This version does not offer offline progress, background polling guarantees or push notifications.

## 1. Deploy the mobile relay

You need Git, Node.js 20.12+, a machine or host that can keep Node running, and a secured public HTTPS endpoint accessible from your phone and ChatGPT. For live reporting you also need a ChatGPT workspace with custom MCP write permissions.

[Download the mobile preview source ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/codex/iphone-progress.zip) or clone this specific branch:

```bash
git clone --branch codex/iphone-progress https://github.com/elvis-ntu/codex-task-progres.git task-progress-mobile
cd task-progress-mobile
npm ci
```

Set your actual public HTTPS hostname. Use only the origin, without `/mcp` or `/mobile`.

**macOS / Linux**

```bash
export PUBLIC_ORIGIN=https://YOUR_HOST
export HOST=127.0.0.1
export PORT=8789
npm run live
```

**Windows PowerShell**

```powershell
$env:PUBLIC_ORIGIN = 'https://YOUR_HOST'
$env:HOST = '127.0.0.1'
$env:PORT = '8789'
npm run live
```

These commands start a local process. They do **not** provision hosting or create a tunnel. Set up an HTTPS ingress/reverse proxy with access controls and request limits suitable for your relay. Forward `/mcp`, `/mobile`, its assets and `/progress-view` to the **same Node process** (and `/progress-state` if using a browser extension). If your hosting platform requires listening on all interfaces, use `HOST=0.0.0.0` behind its protected ingress. Do not expose the unprotected development service directly to the internet.

The process must remain running for the phone to receive updates. A Windows machine that sleeps or shuts down cannot provide progress. The separately developed Windows auto-start branch is not bundled into this mobile preview; use your host's supervisor to keep the mobile relay running. Progress lives in memory, not in a shared database.

## 2. Connect Task Progress to ChatGPT

On ChatGPT **web**, follow the [official custom MCP connection guide](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt). The account and workspace must allow the required write tools. Create or select your authorized custom MCP plugin with the mobile relay's secured `https://YOUR_HOST/mcp` endpoint. Install/approve it and confirm `report_task_progress` and `open_task_progress` are available.

If you already use a live relay, update its deployment, restart the process and refresh its discovered tools in ChatGPT. A service exposing only `show_task_progress` is the separate snapshot-card server.

## 3. Pair and start viewing

1. In iPhone Safari, open `https://YOUR_HOST/mobile`. Do not use `localhost` or `127.0.0.1` from the phone: those point to the phone itself.
2. Tap **Create mobile pairing**. Choose Balanced for milestone updates, or Detailed for more frequent verified counts.
3. Tap **Copy pairing instruction** and paste it into the intended ChatGPT conversation. Select the connected Task Progress Live plugin when requesting multi-step work.
4. Ask for a small task with three verifiable milestones; keep or reopen the Safari viewer to see reports.

Already have a desktop channel? Use **Use an existing pairing** in the mobile page and supply its existing private 64-character writer channel. This is a different credential from a read-only view link. Do not share the writer channel or reuse it across unrelated chats.

To see the optional live card, explicitly ask the assistant to open the live progress card for your pairing. If the host supports it, the same card refreshes without the assistant creating a card at every milestone. If not, use Safari.

## 4. Keep a shortcut for daily use

Choose **Copy read-only link**, open it in Safari, and use Share → **Add to Home Screen**. See [Apple's instructions](https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/ios).

This opens the viewer without writer controls. The owner setup in the original tab uses session storage; closing that tab may require restoring the pairing. Keep the private link secure: anyone with it can read the corresponding progress. It cannot write progress back to your original channel.

## What the numbers mean

A task is complete only when reported complete. This preview shows verified counts and statuses; unknown totals remain unknown. It retains the final snapshot and switches to a new turn when the next initial report arrives. Hidden Safari pages pause polling and refresh on return. If the connection fails, the viewer labels the last result instead of treating it as live.

The relay stores minimal progress in memory for up to 24 hours after the last report; restarting clears it. Removing a local pairing does not revoke previously shared credentials. Keep task titles non-sensitive.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Safari cannot open the page | Public HTTPS origin, proxy route and running process; phone must not use the PC's localhost |
| Page opens but no progress | Confirm successful initial report for this exact pairing on the same relay |
| Only `show_task_progress` appears | Connect the live relay's `/mcp`, not the snapshot server |
| No live card / card stops updating | Check host MCP Apps support and tool connection; use Safari as fallback |
| `Session terminated` | Check deployment and reconnect MCP through the supported ChatGPT flow; verify a new call |
| Empty view after restart | Progress was in memory; start a new reported turn |

**Developer references:** [protocol, data model and privacy details](mobile-development.en.md) · [test and device verification](mobile-verification.md) · [desktop browser setup](https://github.com/elvis-ntu/codex-task-progres/blob/windows/live-autostart-20261202/docs/web-persistent-progress.en.md).

