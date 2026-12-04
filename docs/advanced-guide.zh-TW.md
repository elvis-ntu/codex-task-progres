# 進階版｜在三個工作環境掌握進度

Advanced v0.4.17 適合需要 AI 主動回報詳細工作項目，或使用 Codex 的開發者與研究人員。

[回產品首頁](../README.zh-TW.md) · [English](advanced-guide.en.md)

## 選擇你的工作環境

### Codex CLI

<img src="cli-footer.png" alt="Codex CLI 終端機頁腳進度" width="760">

顯示本機任務、計時與 Codex 支援的狀態資訊。**本機 CLI 不需要 Tunnel 或 API Key。** 需要 Codex CLI 及相容 Node.js。依照[本機 CLI 安裝說明](in-conversation.md)註冊外掛，再在 Codex 的 /statusline 選擇 myGPT Task Progress Bar。

### Codex Desktop

<img src="product/windows-progress.en.svg" alt="Windows Codex Desktop 伴隨面板" width="420">

Windows 可移動的伴隨視窗，可放在 Codex Desktop 旁邊。這不是修改官方 Desktop 的側欄，也不追蹤沒有本機工作紀錄的雲端對話。依照[桌面面板安裝說明](in-conversation.md)準備原始碼與 Node.js，執行 Start-Codex-Progress.cmd。

### ChatGPT Web 詳細回報

<img src="product/web-native-20261202.zh-TW.webp" alt="進階版 ChatGPT 網頁實機畫面" width="680">

透過自己的本機 Relay、OpenAI Secure MCP Tunnel、MCP 工具及瀏覽器外掛接收 AI 回報。詳細回報需要帳號及工作區支援、一次性授權和相容環境。完整操作請看[逐步安裝手冊](web-persistent-progress.md)。

如果只是想看 ChatGPT 的基本活動和時間，改用[標準版](../standard/README.zh-TW.md)，不用安裝上述服務。

## 常見問題

**我需要安裝三個平台嗎？** 不需要，按你的實際工作環境選擇。

**如何更新？** 保留原本安裝目錄及設定。先確認 Edge 實際載入的位置、Windows 服務註冊位置是否相同；若不同，不要只更新其中一個。單一受管理 Git 安裝依[更新手冊](web-persistent-progress.md)使用 Update-Live.ps1；分開安裝的環境不適用這個指令。瀏覽器建置完成後 Reload 原外掛，重啟相關元件並核對實際版本。不要重新輸入金鑰或刪除既有外掛。

**為什麼沒有細項百分比？** AI 需要提供真實工作清單及回報，工作區也必須允許 MCP。請先參閱[進階 Web 問答](web-chat-faq.zh-TW.md)。

**有額外費用嗎？** 計時和本機繪製不呼叫模型；詳細回報可能增加工具用量。平台訂閱、服務及組織授權仍依原本規則。詳見[用量說明](token-efficiency.md)。

進階版仍為開發預覽；完整技術紀錄、安裝限制與歷史版本請見[開發文件](https://github.com/elvis-ntu/codex-task-progres/blob/d507fa4920da1c2201a50efbde0657b8beb4475e/README.zh-TW.md)。
