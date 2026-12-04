# myGPT Task Progress Bar

**不用再一直問 AI：「你做到哪裡了？」**

讓工作狀態、經過時間與可確認的任務進度，留在你正在工作的畫面上。不管是等 ChatGPT 整理資料，還是用 Codex 開發程式，都能更容易掌握目前的狀況。

[English](README.md) · [下載](#立即開始) · [標準版安裝](standard/README.zh-TW.md) · [進階版安裝](docs/advanced-guide.zh-TW.md)

## 選擇適合你的版本

<table>
<tr><th width="50%">Standard 標準版 · v0.1.0</th><th width="50%">Advanced 進階版 · v0.4.17</th></tr>
<tr><td><img src="docs/product/standard-preview.png" alt="標準版在 Chromium 模擬頁面顯示 1/3 工作進度"></td><td><img src="docs/product/web-native-20261202.zh-TW.webp" alt="進階版在 ChatGPT 網頁顯示任務清單與進度"></td></tr>
<tr><td>只想在 ChatGPT 網頁上看到進度？選標準版。<br><b>只需要 Edge 或 Chrome 擴充套件。</b></td><td>想讓 AI 主動回報詳細工作，或追蹤 Codex CLI／Desktop？選進階版。<br>支援本機與進階 Web 整合。</td></tr>
<tr><td><a href="standard/README.zh-TW.md"><b>標準版安裝與使用 →</b></a></td><td><a href="docs/advanced-guide.zh-TW.md"><b>進階版安裝與使用 →</b></a></td></tr>
</table>

*左圖為標準版在 Chromium 模擬頁面的實際渲染；右圖為進階版先前的 ChatGPT 實機驗收畫面。兩版皆為開發預覽版。*

| 功能 | 標準版 | 進階版 |
| --- | --- | --- |
| ChatGPT 網頁輸入框上方的進度條 | 支援 | 支援 |
| 工作狀態與計時 | 支援 | 支援 |
| 顯示工作項目與完成比例 | 網頁提供可辨識清單時 | AI 主動回報時 |
| Codex CLI／Desktop | — | 支援本機工作 |
| API Key、MCP、Tunnel | 不需要 | 詳細 Web 回報需要 |
| Windows 常駐程式 | 不需要 | 詳細 Web 回報需要 |
| 安裝額外開發工具 | 不需要 | 依使用平台而定 |

## 立即開始

### 標準版：最簡單的選擇

1. **[下載 ZIP](https://github.com/elvis-ntu/codex-task-progres/archive/refs/heads/main.zip)**，解壓縮到固定資料夾。
2. 開啟 Edge 的 `edge://extensions/`（Chrome 使用 `chrome://extensions/`），啟用「開發人員模式」，選擇「載入未封裝項目／Load unpacked」，指定解壓後的 **standard/extension** 資料夾。
3. 開啟或重新整理 [ChatGPT](https://chatgpt.com/)，直接使用。標準版預設啟用。

不需要安裝 Git、Node.js、npm，不必設定金鑰、MCP 或常駐服務。原本已裝進階版的人可暫時停用進階版瀏覽器外掛，不必解除安裝。

[完整圖文安裝、更新與常見問題](standard/README.zh-TW.md)

### 進階版：讓進度跟著你的工作

<p align="center"><img src="docs/product/platforms.webp" width="800" alt="Codex CLI、Windows Desktop 伴隨面板及 ChatGPT Web 三個工作畫面"></p>

- **Codex CLI：** 在終端機頁腳查看本機工作與經過時間。
- **Codex Desktop：** 將可移動的伴隨進度面板放在工作視窗旁，不必在對話裡找進度。
- **ChatGPT Web：** 透過進階連線接收 AI 主動回報的任務、數量及完成狀態。

[依照你使用的平台安裝進階版](docs/advanced-guide.zh-TW.md)；如果只是想看網頁上的基本活動，建議先用標準版。

## 你看到的進度代表什麼？

**藍色活動條**表示網頁有處理活動，並不代表完成了某個百分比。若能取得可信的工作清單，才顯示已完成項目數與綠色進度條。若暫時沒有新訊號，畫面會標示等待更新或未確認結束，不會直接假裝完成 100%。

標準版只利用網頁上已呈現的資訊，無法讀取 AI 未公開的工作進度。進階版也需要 AI 確實回報，才能顯示詳細數據。兩版皆不保證精確預測剩餘時間。

## 隱私與費用

標準版在瀏覽器內運作，沒有本專案的外部伺服器，不會傳送對話內容，也不另外呼叫模型 API；只儲存本機啟用開關。進階版的詳細 Web 回報需要自己的服務及授權，可能有額外工具回報用量。ChatGPT、Codex 訂閱及平台使用費用仍依各自規則。

## 需要幫忙？

[標準版常見問題](standard/README.zh-TW.md#常見問題) · [進階版常見問題](docs/advanced-guide.zh-TW.md#常見問題) · [回報問題](https://github.com/elvis-ntu/codex-task-progres/issues)

<details>
<summary>開發者與驗證資訊</summary>

- [標準版原始碼](standard/extension/) · [標準版驗證與限制](standard/VERIFICATION.md)
- [進階版技術文件與歷史紀錄](https://github.com/elvis-ntu/codex-task-progres/blob/d507fa4920da1c2201a50efbde0657b8beb4475e/README.zh-TW.md) · [回報規格](REPORTING.md)
- 標準版 v0.1.0 與進階版 v0.4.17 獨立維護；這次不需改動既有進階版程式或安裝位置。

</details>

> 本專案為獨立社群開發預覽，非 OpenAI 官方產品或背書。標準版已通過 54 項沙盒測試，真實登入後 ChatGPT 與正式瀏覽器安裝仍待驗收。目前尚未上架瀏覽器商店，公開商店發行需確認適用品牌與審核要求。
