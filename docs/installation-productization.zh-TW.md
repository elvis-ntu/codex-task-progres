# Task Progress 產品化：安裝事件檢討與傻瓜安裝路線圖

[English](installation-productization.en.md) · [首頁](../README.zh-TW.md) · [現行 Web 安裝手冊](web-persistent-progress.md)

**2026-12-04 追加驗收：** [實際交付安裝器的沙盒稽核、三個重現缺陷及正式發行阻擋條件](installer-sandbox-verification-20261204.md)。候選版 46/46 通過不代表 Windows 端對端通過。

日期：2026-12-04。狀態：產品設計提案與實機事件紀錄，**不是已發布的安裝器**。以現行 Web v0.4.14、Relay v0.4.10-experimental 為基線。本文件刻意省略真實帳號、組織／工作區／Tunnel ID、Windows 使用者路徑、金鑰與其他私人資訊。

## 1. 產品目標與不可妥協的原則

使用者的工作是使用 AI，不是部署開發環境。公開版需有單一入口、明確的平台選擇、無需終端機指令、最少必要授權、自動診斷與修復，以及可驗證的首次成功。不能把「失敗時停止」當作完成安裝；也不能為了繼續而擅自更動其他工具、繞過授權或安全政策。尚未通過端對端驗收的版本標示 Preview，不宣稱已達一鍵安裝。

產品最終提供 CLI、Codex Desktop 與 ChatGPT Web 三個工作環境。一般使用者不應被要求理解 Git、npm、MCP、Tunnel、API Key、Extension ID 或程式路徑。不同平台的必要授權仍須由使用者完成；「一鍵」是一次啟動引導流程，而非保證完全零點擊、零授權。

## 2. 家用電腦實機事件與教訓

| 階段 | 觀察證據 | 產品教訓 |
| --- | --- | --- |
| 初期安裝 | v1 誤判 Node.js；winget 顯示既有套件並升級，安裝器隨後仍判定失敗 | 不得以偵測失敗推論未安裝，不安裝或更新全域工具 |
| v2 | winget 辨認既有 Git 並升級，安裝器仍表示無法驗證 | 禁止全域套件管理器成為預設相依套件修復路徑 |
| v3 | 使用者在 PowerShell 實際執行 git、node、npm 成功，但安裝器仍誤判 | 驗證真正執行的程式與環境，不只驗證偵測函式 |
| v4 | 改用原生 PowerShell 路徑，仍需使用者下載與反覆操作；沒有 Windows 實機驗收證據 | 不發布僅靜態檢查過的安裝檔 |
| 沙盒候選 | 對話曾回報 42、57、23、29 項不同範圍的測試通過；非本文件重新執行所得，亦非完整 Windows 發行證據 | 測試需涵蓋實際安裝包與 OS 邊界，保存來源版本、原始紀錄及測試範圍 |
| 獨立執行環境 | 實機下載並啟用專屬 Node.js 22.23.5，npm 10.9.9；97 個套件安裝、Web v0.4.14 建置與 Tunnel ZIP 驗證成功 | 專屬 runtime 可避開修改現有系統工具 |
| 常駐服務 | Install-AutoStart.ps1 對 Get-Command 多個 node.exe 的 Source 當成單一路徑，絕對路徑被串接，三次重試均失敗 | 傳遞已驗證的單一絕對路徑；確定性錯誤不能盲目重試 |
| 服務修復後 | Windows 診斷顯示 Relay、NativeSession、TunnelHealth、TunnelReady、AutoStart、版本與排程路徑一致性皆為 True；原本 NativeRecovery 為 empty | 保存已完成階段，分層診斷；本機就緒不代表雲端 MCP 成功 |
| 帳號與工作區 | API 管理帳號與 ChatGPT 帳號不同；實際設定畫面顯示目標 Platform 組織及 ChatGPT 工作區已關聯 | 依組織／工作區授權，不依 Email 相等判斷；不擅自換金鑰 |
| 原 MCP 連線 | 對話工具實際回傳 MCP SSE probe returned 429 from openai.org；本機 ready | 不重裝、不重建 Tunnel、不密集重試；未取得確切 429 根因 |
| 家用 MCP | 新的家用專屬 MCP 可用。初始回報要求連線、connect 回傳 Link offered; continue the task.，之後 running 與 ended 皆回 OK | 使用明確裝置／連線名稱。結果支持新的 MCP 路徑成功，不證明舊路徑指向公司或 429 的原因 |
| 驗收邊界 | 已取得真實本機健康及家用 MCP 回報成功證據；尚無此事件中瀏覽器顯示三項 100%、重開機或全新對話無手動操作的獨立證據 | 端對端 UI、重開機、新對話、並行隔離仍須驗收 |

這次最大問題不是單一 bug，而是開發流程把使用者當成測試環境，且把安全停止、模擬通過與真正完成混為一談。對話中的獨立安裝器和修復檔並非已合併的 repository 發行成品；需整合、測試、發版，不得直接認定 main 已包含它們。

## 3. 現況與目標架構

現況：CLI 有 marketplace、plugin、MCP、statusline 多個本機步驟；Desktop 是本機 Codex 工作紀錄的伴隨面板；Web 使用瀏覽器擴充套件 + Windows native host/Relay + 私有 Secure MCP Tunnel + ChatGPT MCP。CLI 與 Desktop 本機功能不需要 Tunnel。Web 的 Eco 僅計時／活動提示，Balanced、Detailed 需要真實回報。不能從瀏覽器觀測活動推造工作名稱或百分比。

| 產品路徑 | 使用者流程目標 | 優點與成本 |
| --- | --- | --- |
| Local（CLI / Desktop） | 一個 Windows Setup，偵測已安裝 Codex，選擇功能並註冊；宿主必要授權由本人完成 | 不需要自己的雲端服務、API Key 或 Tunnel；先做 |
| Web Basic（可選） | 商店安裝瀏覽器擴充套件，依權限啟用 Eco | 不需 MCP；只能宣稱活動與計時，不是假進度 |
| Web Private（自架） | Setup 完成所有本機工作；逐步引導必要的 Tunnel、Runtime Key、MCP 授權，已存在就沿用 | 目前架構可延續，資料由使用者自己的 Relay 控制；仍有帳號與管理權限門檻 |
| Web Connected（公開完整版，建議評估） | 從官方目錄安裝已審核的 MCP 外掛，在商店安裝 Edge／Chrome 擴充套件；登入／授權與裝置配對 | 一般使用者不必建立自己的 Platform Tunnel 或 Runtime Key；維護者須提供正式 HTTPS MCP、驗證、隔離、維運、預算與隱私保障；尚未完成或核准 |

不要求使用者安裝三個環境；安裝精靈預先選取偵測到的適用元件，由使用者更改。公開完整版不需為了回報工作進度額外呼叫模型 API；若將來增加模型呼叫，須重新評估費用與權限。雲端主機、網路、身份服務與支援仍有成本，不能承諾永久免費。

### 公開 Web Connected 的安全設計候選

ChatGPT 已授權工具 → 公開 HTTPS MCP（OAuth 2.1／PKCE，驗證 token issuer、audience、expiry、scope）→ 使用者／裝置／對話隔離的短期進度事件 → 經授權的瀏覽器擴充套件。配對須明確、可撤銷、可驗證，不能只依 Email、裝置名稱、可猜測的 conversation ID 或全域共用通道授權。既有 Native Session 的安全與回報語意須保留；不得假定現行私有 Relay 可直接公開。瀏覽器只能讀取經授權的自己的工作資料；不抓取聊天歷史、Cookie 或密碼，不要求使用者上傳 API Key，不保存完整提示詞；敏感任務名稱仍可能出現，應最小化、設短保留期限、允許刪除，並公開隱私政策。若裝置關聯不明，提示選擇，不送到其他裝置。禁止以公開免驗證 Relay 或共用維護者金鑰取代個別授權。

需先驗證跨 ChatGPT 工具與瀏覽器可靠的已授權會話配對、宿主工具選取、回報頻率、遺失基準恢復與跨帳號隔離。不能承諾 ChatGPT 在每個對話自動呼叫工具，或官方允許覆寫原生輸入框；持久面板與官方 Plugin Directory 核准是分開的相容性問題。官方公開外掛可能要求桌面／行動端可用及完整功能；我們不規劃手機瀏覽器擴充套件，應先確認不支援持久面板的宿主如何清楚呈現功能或是否符合上架資格，不能宣稱已核准。

## 4. 使用者體驗與實作原則

- 一個版本化 Windows Setup.exe（簽章與可核對雜湊）；在 CI 預建瀏覽器資源及 runtime 相依套件，使用穩定、版本化且可更新的專屬安裝路徑，不把服務指向可隨時清掉的暫存資料夾。保留目前已工作的使用者設定與服務；遷移需先備份、驗收與回復方案。
- 逐平台偵測功能，不依賴系統 Git、Node.js 或 npm，也不改它們、PATH、其他專案、全域 Codex 設定的無關部分。精準註冊自身元件；最小權限；系統管理員或瀏覽器政策限制時說明必要授權，不繞過。
- Edge Add-ons／Chrome Web Store 正式商店版取代手動開發者模式；取得正式擴充套件 ID 後在本機 host manifest 精確設定 allowed_origins。需要 native host 的版本由 Setup 或商店引導安裝 host，不預設強裝擴充套件。
- 以階段化、持久化安裝狀態呈現目前正在做什麼。暫時性網路故障採有上限的退避與快取；確定性錯誤做原因導向修復；需要人的授權則保留所有已完成工作，點一下繼續。檢查點以版本與雜湊驗證，並處理斷電、磁碟空間、權限、服務已存在、非本專案占用連接埠等情況。
- 安裝器內建健康檢查、真正 MCP initialize/tools/list、成功回報與瀏覽器可見工作項驗收（受宿主授權及可測環境限制）。分開顯示「已安裝」「本機正常」「已授權」「首次工作回報成功」，不可用固定文字 Not verified 冒充實測。429 顯示重試建議並遵從 Retry-After；不打爆 API，不旋轉金鑰繞過。
- 一鍵修復、更新及解除安裝：只更動 Task Progress 擁有的項目；保持設定、金鑰與瀏覽器 ID，提供回到上一個健康版本的方式。解除安裝詢問是否清除自身資料，尊重瀏覽器與 ChatGPT 的獨立授權，明確指示撤銷位置。提供可選、遮蔽的診斷包，先讓使用者檢視，不自動上傳。

## 5. 開發優先順序與發行門檻（提案）

P0：把真實安裝器納入 repo 與可重建 CI；修正單一 Node 路徑；Windows 安裝包預建、獨立 runtime、穩定位置、斷點接續、交易式切換與回復；增加新機與舊版遷移回歸。先發布給受控測試者，非直接公開正式版。

P1：統一 CLI/Desktop/Web Private 安裝精靈；已偵測功能建議勾選、逐平台完成或保留進度；提供正式 Edge/Chrome 商店版與固定 ID（待審核）；重做 README 首屏下載、版本、支援平台與故障修復，原始碼安裝移入開發者手冊。核對第三方授權及專案 LICENSE，確定發布權利、簽章及安全更新策略。

P2：先做 Web Connected 的最小安全原型，驗證公開 MCP、OAuth、隔離及裝置配對是否可行；訂出服務成本上限、隱私、支援及維運責任，經維護者決定是否承擔公開託管；準備官方外掛審核。保留自架路徑。不把公開發布或「不用 API Key」寫成已實現功能。

現有 CI 已有 Windows deployment-regression（PowerShell parser/deployment policy、relay-health）以及 Linux 真實 Chromium extension acceptance（新裝、升級、授權與部分恢復），但這些不等同最終 Setup.exe 安裝驗收。新增 CI 執行同一發行候選套件，產生簽章／雜湊、測試紀錄與安裝後證據。Windows runner 能測服務整合；重開機、真實工作區、登入授權、不同瀏覽器設定檔需獨立受控實機或 VM 驗收。公開版最低發行條件：

| 案例 | 通過條件 |
| --- | --- |
| 空白 Windows、已有多版本 Node/Git、PATH 異常、路徑空格／非 ASCII | 不修改系統工具；選取的功能安裝成功 |
| 網路斷線／429／損毀 ZIP／磁碟不足／中斷 | 可修復則成功；不可立即修復則保留成果、解釋原因與下一步 |
| 既有正常安裝、已授權、部分安裝、升級失敗 | 原有可用功能及憑證不受損；復原或接續，不重填金鑰 |
| 新裝、重開機、兩台電腦、多帳號／多瀏覽器設定檔 | 不串資料；選定裝置，真實任務及終態可見 |
| Web 連線測試 | 正確工作區及 MCP、首次授權、工具成功、可見的真實進度與完成狀態；無回報就明確顯示未回報 |
| 無權限、使用者拒絕或未安裝 Codex | 其他可用元件仍可完成；清楚顯示限制，不擅自改權限或裝 Codex |
| 更新與移除 | 保留不相關檔案、原有工具與使用者設定；正確清除自有元件／撤銷方式 |

建議產品驗收目標（不是測量結果或承諾）：本機路徑零終端機指令、一次下載與一次啟動；一般 Web Connected 使用者零手填金鑰、ID 或 URL；所有必要同意由使用者完成；10 位未參與開發的測試者中至少 9 位在不需開發者協助下完成支援環境中的首次可見進度（記錄安裝耗時、點擊數、完成率及失敗類型；分開本機與 Web 樣本）。硬性門檻是零擅自修改原有開發工具、零跨帳號資料洩漏、所有已知嚴重缺陷修復、端對端驗收通過。測試者資料須同意且匿名化。

## 6. 公開發行限制與原始參考

查核日期 2026-12-04。以下是現行文件的能力與限制，不是上架核准：

- [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels)：私有部署須有 Tunnel ID、runtime key、正確組織／工作區授權；不同帳號並非障礙。不要將自架流程的必要權限說成可自動繞過。
- [Remote MCP review](https://developers.openai.com/plugins/deploy/app-review)、[Plugin submission](https://developers.openai.com/plugins/deploy/submission)：公開 MCP 外掛須有穩定公開 HTTPS 服務與發行者身分驗證、審核；不是每個使用者自行建立私有 Tunnel。
- [Desktop-only plugins](https://developers.openai.com/plugins/deploy/desktop-only)：本機 MCP 公開提交有合作夥伴核准限制。不能假定本機 Codex plugin 已有公開目錄資格。
- [MCP authentication](https://developers.openai.com/plugins/build/auth)、[Plugin guidelines](https://developers.openai.com/plugins/plugin-guidelines)：使用者特定資料／寫入須驗證授權，遵守 OAuth、隱私、最小資料與發行政策。
- [Edge native messaging](https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/native-messaging)、[Edge publishing](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension)、[Chrome native messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging)：瀏覽器套件與 native host 分別有生命週期；正式商店版能減少手動 ID 設定，但仍須尊重安裝與權限確認。

這份文件是後續開發的驗收契約候選；尚未實作新版 Setup、商店上架、公開 MCP、OAuth 或正式產品測試。
