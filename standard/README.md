# Standard | Install the extension and get started

Standard v0.1.0 is for anyone who wants a simple ChatGPT activity and progress panel without setting up services, API keys, or background programs.

[Product home](../README.md) · [繁體中文](README.zh-TW.md)

<img src="../docs/product/standard-preview.png" alt="Standard progress panel" width="720">

*Actual Chromium rendering on a synthetic test page: a recognized list with one of three completed tasks shows 33%. Not a live ChatGPT screenshot.*

## Three steps

**1. [Download ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip).** Extract the archive to a permanent folder; do not load files directly from the ZIP.

**2. Load the extension.** Open `edge://extensions/` (Chrome: `chrome://extensions/`). Enable Developer mode and click **Load unpacked**. Choose **standard/extension** within the extracted project. The folder contains manifest.json and the card should say **myGPT Task Progress Bar - Standard**.

**3. Open or refresh ChatGPT.** Ask your usual questions. The panel appears above a recognized message composer. Use the toolbar icon to turn it on or off. No account setup or connection settings are required.

If Advanced is installed, temporarily disable its browser extension and refresh. Standard also yields when the Advanced panel is present. The two editions are separate; retain your Advanced files and settings.

## Everyday use

- **Ready:** no new work observed.
- **Working:** activity and timer; no guessed percentage.
- **Visible tasks:** confirmed completion count and percentage.
- **Waiting / no signal:** the panel waits for new evidence instead of assuming the job finished.

## Updates and removal

Download the newer version, back up the existing folder, replace the complete Standard extension files in the same loaded directory, then click Reload on the browser extensions page and refresh ChatGPT. Keep the same path and do not remove the installed extension. Store-based automatic updates are not available yet.

Disable or remove Standard through your browser's extension manager to stop using it; this does not remove Advanced.

## FAQ

**Why is there a timer but no percentage?** The page has not exposed a reliable task list. This is normal, not a connection error. Choose Advanced if you need AI-reported tasks.

**Why is the panel missing?** Check that the extension is enabled, allowed to run on ChatGPT, and that you refreshed the conversation. Standard hides itself if Advanced is displaying its own panel. Some layouts may not yet be recognized. Check the toolbar's status and report the problem; do not install a server to troubleshoot Standard.

**Does it send my chats or read passwords?** It runs only on ChatGPT and saves its local enable/disable preference. It does not send content externally, modify or submit prompts, or need cookies or API keys.

**Mobile or other AI websites?** This preview targets desktop Edge/Chrome on ChatGPT. Page redesigns or background throttling may affect observation.

Independent development preview: 54 sandbox checks passed. Actual extension installation and real signed-in ChatGPT compatibility remain to be verified. [Developer verification](VERIFICATION.md).
