# myGPT Task Progress Bar

**Stop asking AI, “How far along are you?”**

Keep activity, elapsed time, and observable task progress in view while ChatGPT works or while you develop with Codex.

[繁體中文](README.zh-TW.md) · [Download](#get-started) · [Standard setup](standard/README.md) · [Advanced setup](docs/advanced-guide.en.md)

## Choose your edition

<table>
<tr><th width="50%">Standard · v0.1.0</th><th width="50%">Advanced · v0.4.17</th></tr>
<tr><td><img src="docs/product/standard-preview.png" alt="Standard showing one of three tasks on a Chromium test page"></td><td><img src="docs/product/web-native-20261202.en.svg" alt="Advanced reporting tasks in ChatGPT Web"></td></tr>
<tr><td>Just want a progress bar in ChatGPT?<br><b>Install only the Edge or Chrome extension.</b></td><td>Need detailed AI-reported milestones or local Codex tracking?<br>Choose the advanced integrations.</td></tr>
<tr><td><a href="standard/README.md"><b>Install and use Standard →</b></a></td><td><a href="docs/advanced-guide.en.md"><b>Install and use Advanced →</b></a></td></tr>
</table>

*Left: actual Standard rendering on a synthetic Chromium test page. Right: an earlier real ChatGPT acceptance capture of Advanced, with English labels. Both editions are development previews.*

| Feature | Standard | Advanced |
| --- | --- | --- |
| Progress above the ChatGPT message box | Yes | Yes |
| Activity and elapsed time | Yes | Yes |
| Tasks and completion percentage | When a recognizable visible list exists | When the AI reports them |
| Codex CLI / Desktop | — | Local work |
| API key, MCP and tunnel | Not needed | Needed for detailed Web reporting |
| Windows resident program | Not needed | Needed for detailed Web reporting |
| Developer tools to install | Not needed | Depends on platform |

## Get started

### Standard: the simplest option

1. **[Download ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip)** and extract it to a permanent folder.
2. Open `edge://extensions/` (Chrome: `chrome://extensions/`), enable Developer mode, and choose **Load unpacked**. Select **standard/extension** inside the extracted folder.
3. Open or refresh [ChatGPT](https://chatgpt.com/). Standard is enabled by default.

No Git, Node.js, npm, API key, MCP, tunnel, or operating-system service. If you already use Advanced, temporarily disable its browser extension to try Standard; do not uninstall it.

[Illustrated setup, updating, and FAQ](standard/README.md)

### Advanced: progress wherever you work

<p align="center"><img src="docs/product/platforms.webp" width="800" alt="Codex CLI, Windows desktop companion, and ChatGPT Web progress panels"></p>

- **Codex CLI:** see local milestones and elapsed time in the terminal footer.
- **Codex Desktop:** keep a movable companion panel next to your work window.
- **ChatGPT Web:** receive detailed task reports through the optional advanced connection.

[Choose your Advanced installation](docs/advanced-guide.en.md). For basic web activity, start with Standard.

## What does the bar mean?

A blue activity bar means the page is doing something, not that a particular percentage has finished. A green bar and task count appear only when there is a verified list. If activity cannot be confirmed, the panel indicates that it is waiting for evidence rather than inventing 100%.

Standard only observes information presented by the web page. It cannot access hidden AI progress. Advanced requires actual task reports. Neither edition guarantees an exact finish-time estimate.

## Privacy and cost

Standard runs in your browser, uses no external project service or additional model API calls, and stores only its local on/off preference. Advanced's detailed Web integration requires your own services and permissions; reporting may add tool usage. ChatGPT and Codex subscription or platform charges remain separate.

## Help

[Standard FAQ](standard/README.md#faq) · [Advanced FAQ](docs/advanced-guide.en.md#faq) · [Report an issue](https://github.com/elvis-ntu/codex-task-progres/issues)

<details>
<summary>Developer and verification information</summary>

- [Standard source](standard/extension/) · [Verification and limitations](standard/VERIFICATION.md)
- [Advanced technical documentation and history](https://github.com/elvis-ntu/codex-task-progres/blob/d507fa4920da1c2201a50efbde0657b8beb4475e/README.md) · [Reporting specification](REPORTING.md)
- Standard v0.1.0 and Advanced v0.4.17 are maintained independently. Existing Advanced code and installation locations are unchanged.

</details>

> Independent community development preview, not an official OpenAI product or endorsement. Standard passed 54 sandbox checks; real signed-in ChatGPT and actual extension installation acceptance remain outstanding. Not yet listed in browser stores; public store distribution requires applicable brand and review clearance.
