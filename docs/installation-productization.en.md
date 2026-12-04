# Task Progress productization: installation retrospective and roadmap

[繁體中文](installation-productization.zh-TW.md) · [README](../README.md) · [Current Web setup](web-persistent-progress.en.md)

**2026-12-04 additional audit:** [Exact delivered installer sandbox verification and release blockers](installer-sandbox-verification-20261204.md). Candidate 46/46 does not constitute Windows end-to-end acceptance.

2026-12-04. Proposed product plan and incident record, **not a released installer**. Baseline: Web v0.4.14, Relay v0.4.10-experimental. Personal accounts, organization/workspace/tunnel IDs, Windows paths and credentials are intentionally omitted.

## Goal

One setup entry point for CLI, Codex Desktop and Web. Non-developers should not need to understand Git, Node, npm, MCP, tunnels, keys or paths. Automatically complete and repair everything the installer owns. Preserve working system tools and credentials. Request explicit platform consent where required. One-click means one guided starting point, not bypassing browser, OS or ChatGPT authorization. Do not market preview builds as verified one-click releases.

## Incident record

| Stage | Evidence and lesson |
| --- | --- |
| v1 and v2 | Failed to detect installed runtimes; winget upgraded existing Node and Git, then setup still failed. Never treat a failed lookup as absence or change global developer tools. |
| v3 and v4 | Native commands worked in PowerShell but installer detection failed; further downloads and manual actions were needed. Static checks alone are insufficient. |
| Sandbox work | The conversation reported separate suites of 42, 57, 23 and 29 passing cases; these are historical reported counts, not tests rerun for this document or evidence of full Windows setup. Test the actual distributed package. |
| Portable runtime | Real installation prepared private Node 22.23.5/npm 10.9.9, installed 97 dependencies, built Web 0.4.14 and verified tunnel archive. Private runtime avoids changing system tools. |
| Service error | Install-AutoStart.ps1 treated the Source values from multiple Get-Command node.exe results as one executable; three retries failed. Pass a single verified absolute path, classify deterministic errors and repair rather than blindly retry. |
| Repaired local install | Relay, NativeSession, TunnelHealth, TunnelReady, AutoStart, matching versions and paths reported True. NativeRecovery was empty before a successful binding. Local readiness is not proof of remote MCP or UI success. |
| Different accounts | API administrator and ChatGPT user were different; screenshots showed the intended organization/workspace associated. Check associations and authorized roles, not equality of email addresses. |
| Original app | Real tool calls returned MCP SSE probe returned 429 from openai.org while local services were ready. Exact cause remains unconfirmed; do not reinstall or rotate keys. |
| Home-specific app | New home MCP returned a link request, connect returned Link offered; continue the task., and running/end reports returned OK. The new route worked; the old route's actual destination and reason for 429 were not proven. |
| Remaining acceptance | No independent screenshot of the home panel completing all three rows, reboot recovery, or hands-off fresh-chat acceptance was supplied in this incident. |

Conversation-delivered installer/repair files are not verified repository release artifacts. Integrate the actual installer into source control and CI before release. Safety stops and simulation success must not be counted as successful installation.

## Product routes

| Route | Desired experience | Trade-off |
| --- | --- | --- |
| Local CLI/Desktop | One setup detects installed Codex, enables chosen components with consent | No tunnel or API key required for current local-only functions; prioritize |
| Optional Web Basic | Store extension, permissions, Eco timer/activity | No MCP; do not invent task names or completion |
| Web Private | Installer prepares native host, private relay, and runtime; guides authorized tunnel/key/MCP setup and reuses existing settings | User-controlled deployment, retains unavoidable private tunnel setup |
| Web Connected | Reviewed public MCP plugin + browser-store extension; explicit login/consent and device pairing | No user-managed Platform key or tunnel; requires secure hosted service, budget, privacy, maintenance and approvals; proposed, not implemented |

Keep independent components optional. Do not force all three installations. The hosted service need not call model APIs merely to relay progress; hosting, identity, traffic and support still cost money. No claim of perpetual free service.

Candidate hosted design: authorized ChatGPT tool → stable public HTTPS MCP with OAuth 2.1/PKCE and validated issuer/audience/expiry/scopes → short-lived, isolated user/device/conversation progress events → authorized extension. Prove secure binding and revocation; never authorize using email, a guessed conversation identifier, or a shared global channel alone. Do not publish the existing unauthenticated private relay. No bundled maintainer secrets, user API key uploads, prompt history or cookie scraping. Minimize task labels, disclose data practices and retention, enable deletion. Fail closed on ambiguous device binding without discarding completed setup. Preserve truthful progress and recovery semantics. Host tool selection and automatic invocation are not guaranteed. Directory eligibility and persistent browser panel compatibility are distinct; the project does not plan a mobile browser extension. Verify public review requirements for supported surfaces and a useful fallback before claiming eligibility.

## Implementation priorities

- P0: versioned, signed Windows Setup.exe with prebuilt assets and private runtime; no global Git/Node/npm changes, stable install directory, checkpoints and verified downloads, bounded retry, transactional activation and rollback, exact runtime executable. Integrate actual distributable into repository and CI.
- P1: one setup wizard for chosen CLI/Desktop/Web Private components, automatic detection without unsafe modifications, official Edge/Chrome store submissions and fixed native-host allowed origins. Update landing-page download and developer documentation. Review project licensing, third-party rights, signing and update safety.
- P2: prove secure hosted MCP and pairing with OAuth in a small prototype; validate privacy, isolation, cost ceiling and maintenance owner; obtain publisher approval and submit public plugin only after maintainer decision. Keep self-hosted route.

Retain necessary browser/OS/ChatGPT consent. Do not alter organization policy or unrelated projects. Use cache, bounded backoff and cause-specific repair; resume only verified checkpoints. For persistent blockers, explain and preserve working components. Separate installed/local ready/authorized/first report visible; test actual MCP initialize/tools/list and UI. Add one-action repair and update, rollback, and uninstall of owned resources only, with clear independent authorization revocation. Diagnostics should be opt-in and redacted, never uploaded automatically. Avoid mutable temporary source roots for services.

## Release gate

Existing CI includes Windows deployment parser/policy and relay-health checks, plus actual Chromium extension acceptance for install/upgrade/permission/recovery. This is not equivalent to Windows Setup.exe acceptance. CI must exercise the exact release package and retain logs and checksums. Real reboot, authorized ChatGPT workspace, browser profiles and account/device routing need controlled VM or live acceptance, not user-as-tester.

Test clean Windows; multiple runtimes, missing PATH, spaces and non-ASCII paths; pre-existing installations and partial migrations; transient and persistent network failures, 429, corrupt archives, disk exhaustion, interruptions, denied permissions and occupied ports; upgrade/rollback/uninstall; real reboot and fresh chats, account/device isolation and genuine visible task completion. Ensure no unrelated developer tool changes, no cross-user data leakage and no known critical defects. A skipped required test is not a pass.

Proposed UX targets, not measured results: zero terminal commands for local setup, one download and launch; zero manually entered keys/IDs/URLs for connected Web users; necessary consent remains explicit. At least 9 of 10 independent newcomers in supported environments complete first visible progress without developer help; record elapsed time, clicks, completion and failure types separately for local and Web paths. Obtain consent and anonymize observations.

## References checked 2026-12-04

- [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels): private tunnel requires ID, runtime key and authorized organization/workspace associations.
- [Remote MCP review](https://developers.openai.com/plugins/deploy/app-review), [submission](https://developers.openai.com/plugins/deploy/submission): stable public HTTPS and verified publisher/review for public remote MCP.
- [Desktop-only plugins](https://developers.openai.com/plugins/deploy/desktop-only): local MCP public submissions require approved partner access.
- [Authentication](https://developers.openai.com/plugins/build/auth), [plugin guidelines](https://developers.openai.com/plugins/plugin-guidelines): authenticated user-specific data/actions, minimum permissions and privacy.
- [Edge native messaging](https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/native-messaging), [Edge publishing](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension), [Chrome native messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging): extension and native host lifecycle and permissions.

This is a proposed acceptance contract. Setup implementation, store publication, hosted MCP, OAuth and production acceptance remain unfinished.
