# Advanced | Progress across three work environments

Advanced v0.4.17 is for developers and researchers who need explicit AI-reported tasks or local Codex tracking.

[Product home](../README.md) · [繁體中文](advanced-guide.zh-TW.md)

## Choose your platform

### Codex CLI

<img src="cli-footer.png" alt="Codex CLI terminal footer" width="760">

See local task milestones, timing and supported status information. **Local CLI does not require a tunnel or API key.** Requires a compatible Codex CLI and Node.js. Follow the [local CLI setup](in-conversation.en.md), then choose myGPT Task Progress Bar in /statusline.

### Codex Desktop

<img src="product/windows-progress.en.svg" alt="Windows companion panel" width="420">

Keep a movable Windows companion panel next to your Codex Desktop window. It does not replace the official app's sidebar or track cloud-only conversations with no local session log. Follow the [desktop setup](in-conversation.en.md) and run Start-Codex-Progress.cmd.

### Detailed ChatGPT Web reporting

<img src="product/web-native-20261202.en.svg" alt="Advanced ChatGPT Web acceptance capture" width="680">

Receive AI task reports through your own local Relay, OpenAI Secure MCP Tunnel, MCP tool, and browser extension. Account/workspace support, initial authorization and a compatible environment are required. Follow the [step-by-step Web setup](web-persistent-progress.en.md).

If you only want basic Web activity and time, use [Standard](../standard/README.md) without those services.

## FAQ

**Must I install all three?** No. Choose the platform you actually use.

**How do I update?** Keep existing installation paths and settings. Check both the actual browser extension directory and the registered Windows service root. Update-Live.ps1 is for a single managed Git checkout, not a separate ZIP installation or split roots. See the [update guide](web-persistent-progress.en.md). Rebuild and reload the same browser extension, restart the relevant components, and verify their running versions. Do not delete the extension or re-enter keys for routine updates.

**Why are detailed percentages missing?** The AI needs to report real tasks and the workspace must permit the MCP tool. See the [Web FAQ](web-chat-faq.en.md).

**Extra costs?** Local rendering and timing do not call the model. Detailed reporting can add tool usage; platform subscriptions, services, and permissions remain separate. See [usage notes](token-efficiency.en.md).

Development preview; [technical history and limitations](https://github.com/elvis-ntu/codex-task-progres/blob/d507fa4920da1c2201a50efbde0657b8beb4475e/README.md).
