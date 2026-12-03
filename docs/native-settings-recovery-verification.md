# Native settings recovery — v0.4.11 (2026-12-03)

## Observed failure and scope

The user's actual Edge screenshot showed global setup and Native Session checked, but the panel said "Open extension to enable global setup". The stored browser record could not be read directly. This release fixes several reproducible matching failure conditions; it does not establish the unique cause on the user's PC.

## Changes

- Pairing failures return specific bounded diagnostic codes, including absent global setup, disabled setup, missing identity/credential, invalid override, unsupported route, missing worker response, and read errors.
- For an already opted-in local Native Session with an intact seed, use the previously granted Native Messaging/loopback permissions to authenticate a replacement installation credential against the actual local Relay. Recover missing keys and rejected (HTTP 401) credentials, including claims. Never change the seed, overwrite saved consent, or infer a new conversation binding. Abort recovery if saved settings change during it. Explicit opt-outs and per-chat overrides retain precedence.
- Save global settings is an explicit user action; when Native is selected and a credential is missing, obtain the credential from the registered local host and verify it before saving. No manually pasted key is required. If authorization/validation fails, retain the previous settings and show a failure message.
- Extension v0.4.11. Relay v0.4.10-experimental unchanged.

## Evidence

| Test | Result |
|---|---|
| [Red worker run 47080224111](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47080224111) | Old production code: 1/11 passed |
| [Initial green worker run 47080407274](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47080407274) | 11/11 |
| [Initial installed browser run 47080407042](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47080407042) | Real installed Chromium missing-key recovery: task rows 1/3, 2/3, 3/3; full Node 137/137 |
| [Final targeted run 47080747182](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47080747182) | 12/12 |
| [Final installed browser run 47080747160](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47080747160) | Fresh 14, baseline 21, candidate upgrade 21, direct upgrade 17, credential recovery 11 named checks (84 total); Node 138/138 |
| [Windows deployment](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47080965738) and [Native reporting mode](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47080965608) PR checks | Passed |

Exact tested head `6558bf906c037e4ec72397dc68b01c2f4c4519d4`, PR #12 merged at `979070a01b20ed2a7206763d33444cc4bf8e3ca6`. The duplicate PR browser run was still in progress at merge; the exact head had passed the full push browser gate. The CI artifact contains actual screenshots and bounded HTTP traces. The browser fault injection deliberately removes a test installation key while retaining the enabled/Native flags and existing seed. Actual Native Messaging and HTTP/MCP recovery are exercised. A separate case removes the old Native flag/key and restores it through the actual popup Save button, after which Balanced reports without a new claim. The test host is synthetic ChatGPT with an isolated Linux Native Messaging host and pre-granted permissions; this is not actual Windows/Edge/hosted ChatGPT acceptance.

## 繁體中文摘要

全域與 Native 已勾選仍可能因憑證遺失或失效而沒有工作項目。v0.4.11 修正已授權情境的憑證恢復，並提供明確錯誤原因及實際儲存按鈕的恢復功能。不得自動重設識別、略過個別停用或覆寫原授權。最終 Chromium 84 項具名檢查與 Node 138/138 通過。仍無法確認使用者電腦的唯一根因；沙盒使用合成 ChatGPT 與 Linux 主機，並非 Windows 實機驗收。
