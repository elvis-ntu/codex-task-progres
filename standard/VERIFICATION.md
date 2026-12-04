# Standard v0.1.0 — Verification record

This document preserves the scope and limitations of the 2026-12-04 sandbox delivery. It is developer-facing; ordinary users should start with [installation](README.md) or [繁體中文](README.zh-TW.md).

- Original delivery: 54/54 executable checks passed — 20 core state-machine, 6 package/permission, 28 Chromium synthetic-page integration checks.
- Environment: Linux x86_64, Node.js v22.16.0, Chromium 144.0.7559.96, Python Playwright. Browser fixtures used the shipped scripts on synthetic DOMs, with a controlled storage stub and no real ChatGPT account.
- Publication: the 10 installable files under extension/ were compared by Git blob SHA with the previously delivered ZIP. They are byte-identical. The source ZIP's SHA256 inventory was also checked in the sandbox; 26 Node tests were rerun successfully before publication.
- [Cropped Chromium preview](../docs/product/standard-preview.png) is derived from the actual synthetic test screenshot, not a live ChatGPT capture.
- No claim of actual Windows/Edge extension installation, store approval, or universal signed-in ChatGPT compatibility. Sandbox navigation to ChatGPT and browser extension management pages was blocked by administrator policy. No policy bypass was attempted.
- Recognized tasks and phases are experimental semantic adapters. Missing or ambiguous evidence must fall back to unknown progress and activity; no hidden APIs or guessed percentage.
- The original downloadable sandbox ZIP includes complete test fixtures, raw logs, screenshots, and SHA256SUMS. Source and tests in this repository are separate from the existing Advanced root.

Privacy boundary: only the local on/off preference is persisted, no project network requests, no prompt injection/submission, no MCP/native messaging, no external service. The standard manifest is restricted to ChatGPT and storage.

The earlier Advanced release and historical technical documentation are preserved in their original revision: [v0.4.17](https://github.com/elvis-ntu/codex-task-progres/blob/d507fa4920da1c2201a50efbde0657b8beb4475e/README.md).
