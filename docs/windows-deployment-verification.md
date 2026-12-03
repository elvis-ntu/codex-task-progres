# Windows deployment and reboot evidence — 2026-12-03

[繁體中文摘要](#繁體中文摘要) · [English FAQ](web-chat-faq.en.md) · [繁體中文 Q&A](web-chat-faq.zh-TW.md)

## Observed evidence (Relay v0.4.9-experimental, extension v0.4.7)

Paths below are deliberately generalized; no account identifiers, keys, claim tickets or private recovery files are recorded.

| Observation | Evidence / status |
|---|---|
| Old local checkout | git pull refused to overwrite two modified files; 142 commits behind. Local edits were stashed, then fast-forward and build succeeded. |
| Different actual install root | Local health still returned v0.4.2-experimental after updating the other checkout. Saved settings identified a different root. |
| Task Scheduler access denied | Register-ScheduledTask returned 0x80070005, but the old installer printed a success message and changed settings. Set-ScheduledTask initially returned the same error. |
| Existing task corrected | After same-account elevation, the task's Execute, Arguments and WorkingDirectory showed the intended launcher and new checkout. |
| Recovery initialized | /health: ok true, v0.4.9-experimental, nativeSession true, nativeRecovery empty. First report asked for connect; offer sent; subsequent reports OK. User then reported nativeRecovery ready. |
| After reported Windows reboot | Same conversation: sequence 0, 1, 2, 3 all returned OK; no connect_task_progress call. This is evidence of automatic report/link recovery, not browser-rendering confirmation. |

Do not promote the last row into visual end-to-end acceptance. Fresh-chat-after-reboot, simultaneous live chats, actual Edge DOM rendering in this round, and the new deployment changes on this particular Windows machine remain unverified. Earlier sandbox evidence is in [sandbox-recovery-verification.md](sandbox-recovery-verification.md).

## Changes in this update

- Relay is deliberately unchanged (v0.4.9-experimental). Browser extension v0.4.8 surfaces installed extension version, running Relay version, nativeRecovery and bounded warnings for a too-old Relay, disabled Native Session and recovery errors.
- Installer checks and verifies the scheduled action before replacing launcher/settings/credentials. A same-path update does not write the task. An intentional move preserves the existing task principal, triggers and settings. Failed schedule writes stop installation; disabled tasks remain disabled. If a later file operation fails after schedule verification, installation may still be incomplete; inspect diagnostics and retry explicitly.
- Stop waits for the managed task and loopback ports to stop; no arbitrary processes are terminated. Start verifies root agreement and the actual Relay version and Native Session setting, not just HTTP availability. Tunnel and MCP acceptance are separate.
- Update-Live.ps1 checks the installed root and clean main checkout, stops on failed Git/npm/tests/build commands and restarts only after those checks. It never automatically stashes, force-resets, re-registers a task or changes credentials.
- Check-Connection.ps1 and the tray diagnostics show checkout/configured/scheduled roots and actual/expected Relay versions. Only sanitized public health fields are displayed.
- New Windows regression script uses the real Windows PowerShell parser and deterministic task-command fixtures, no actual Task Scheduler changes. Browser diagnostic tests use synthetic health values. The Windows CI run below passed this suite.

## Verified locally in this Linux sandbox

Original browser diagnostics blob 01012752b88b689bec0e6e5ee7755cdb4bac6d31 matched the GitHub source. The new diagnostic tests first failed on the old module (0/5), then passed (5/5) after adding inspectRelayHealth. Node v22.16.0. The sandbox does not contain PowerShell or Windows Task Scheduler; the new Windows tests were not run locally. The subsequent Windows CI result is recorded below.

```sh
node --test web-extension/relay-health.test.mjs
```

```powershell
# On Windows; does not alter the installed task.
.\windows\Test-Live-Deployment.ps1
# Normal installed checkout diagnostics:
.\Check-Connection.ps1
```

## Windows CI result (2026-12-03)

[GitHub Actions run 47037053824](https://github.com/elvis-ntu/codex-task-progres/actions/runs/47037053824) checked out `e343beca41bd4fe55c251c2643ef6fb66fdddec5` before merging PR #9. The Windows job completed successfully: **24/24 PowerShell assertions** (real parser, deterministic mocked task commands, path/version policy and installer ordering) and **5/5 Node diagnostic tests**, zero failures. This is Windows CI verification, not a test that modifies a real installed scheduled task. The already-tested Relay implementation was unchanged. The newly updated installer, updater and extension still require full acceptance on an actual managed installation; no new key or reinstallation is required for a normal same-path update.

## 繁體中文摘要

本次實機確認舊版程式執行路徑與 Git 更新目錄不同；排程修改曾被 Windows 拒絕，使用同一帳號授權提升權限後已確認排程路徑正確。重開機前 Relay v0.4.9 的 nativeRecovery 由 empty 變 ready。使用者回報已重開機後，原對話四次 MCP 回報都成功且沒有重新握手。**尚未取得本輪瀏覽器畫面與重開機後全新對話的端對端證據。** 不公開使用者路徑、憑證或恢復檔。

本次不更動已測試的 Relay；改善安裝器、啟動停止驗證、例行更新與擴充套件 v0.4.8 的版本診斷。Linux 沙盒新增診斷測試先失敗後 5/5 通過；GitHub Actions 的 Windows runner 已實際執行：24/24 項 PowerShell 語法與部署規則斷言、5/5 項 Node 診斷測試通過。排程命令使用測試替身，並未修改真正的 Windows 排程；新版安裝器與更新腳本的實機安裝驗收仍未完成。
