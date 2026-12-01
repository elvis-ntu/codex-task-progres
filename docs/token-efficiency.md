# Token 使用效率

**[English](token-efficiency.en.md)** · **繁體中文**

Plugin v0.4.0 / Browser Extension v0.2.0。計時、UI 更新及瀏覽器輪詢不呼叫模型；長時間顯示不會按秒增加模型 Token。額外用量來自模型讀取工具／指引及進度回報，不應把網路資料量直接換算為 Token。

## 目標與不變條件

面板仍常駐，計時與渲染不呼叫模型。使用原生計畫或增量回報，不以時間推估百分比；只有全部完成才 100%。模型是否回報及訂閱額度由宿主決定。

## 模式

| Mode | CLI | Web |
| --- | --- | --- |
| Eco | 原生計畫 + 本機計時；移除額外提示 | 觀測宿主工作計時；不讀遠端 MCP 進度 |
| Balanced | 在既有計畫的主要里程碑附計數；若無原生工具，使用本機 `set_tasks` 增量回報 | 初始、主要階段改變、結束；增量 |
| Detailed | 必要時使用 reporter 計數 | 驗證子項數量或狀態變更時增量 |

Web 模式由擴充套件選擇並儲存，Balanced 為配對預設；CLI 由使用者 AGENTS.md 指引選擇回報策略（詳見 REPORTING.md）。Eco 要取消選用額外 MCP/skill 才能避免工具定義成本；不保證原本的 AI 工作本身不使用 Token。

## 模式切換與增量協定

CLI 見 [REPORTING.md](../REPORTING.md#繁體中文)；Web 見[擴充套件設定](web-persistent-progress.md)。模式切換後應替換舊指引。對同一進度通道，新的多步驟回合用獨特 `turnId`、`sequence=0`、`status=running` 和初始清單開始。後續序號遞增，`patch=true` 只送有變更的任務（同一標題覆寫、保留其他任務與順序）；若需刪除／重排，使用 `patch=false` 或省略 `patch` 並傳完整清單。結束或中斷使用 `ended`／`interrupted`，空的增量清單保留最後結果。不確定的計數應省略，不得用時間推估百分比。工具定義已縮短，但工具是否被載入、模型實際回報頻率與快取均由宿主及工作流程決定。

## 可重複的資料量比較

執行 `npm run benchmark:progress`。使用同一組 10 任務、每任務 5 個已驗證單位，所有非 Eco 模式皆驗證最終 10/10 與 100%。

| Scenario | Calls | Compact JSON argument bytes |
| --- | ---: | ---: |
| Legacy full | 53 | 49029 |
| Detailed delta | 52 | 13866 |
| Balanced delta | 12 | 4222 |
| Eco | 0 | 0 |

Detailed 對比 legacy 在相近回報頻率下降 71.7%；Balanced 下降 91.4%，其中含刻意降低回報頻率，不能當成相同時間解析度。這是實測資料量，不是 Token、帳單或額度。若要使用自己的 tokenizer，可以用 `node scripts/progress-payload-benchmark.mjs --json` 輸出合成請求，逐筆 tokenization；不可對合併的全部 JSON 一次 tokenize 而當成模型的真實輸入量。

## 真實 Codex Token A/B

1. 使用相同模型、推理等級、專案快照、相同指令，開兩個全新的本機 Codex 對話。A 停用額外回報工具及指引，B 選定模式；其餘工具保持相同。
2. 各自完成相同工作並記下對應的 rollout JSONL（`CODEX_HOME/sessions` 下；不要上傳含對話的檔案）。
3. 在本機執行 `node scripts/compare-codex-usage.mjs <off.jsonl> <on.jsonl>`。工具只讀 `token_count.info.total_token_usage` 的最新累計數，輸出 input/cached input/output/reasoning/total，沒有相容事件會明確失敗。快取、推理可能為其他欄位的子集，不可重複相加。
4. 建議至少重複三輪並交錯順序，控制任務完成品質及工作量，分開記錄快取與實際回報次數。不同模型輸出、上下文、額度結算使單輪差值不構成因果證明。

目前已實作比較工具與確定性資料量測試，尚無真實模型 A/B 結果；勿將 72% 或 91% 宣稱為 AI Token 節省率。

## 驗證狀態

PR #2 記錄 7 項核心／模式測試通過，並以合成累計計數測試用量比較工具。固定基準與比較工具已實作；真實模型 A/B、訂閱額度、完整整合測試及官方 ChatGPT 網頁／桌面實機驗收尚未確認。正式驗收前請在適合的本機環境執行 `npm test` 與 `npm run benchmark:progress`。

CLI fallback / CLI 備援：see [cli-fallback.md](cli-fallback.md). The synthetic Web payload benchmark does not measure this CLI fallback's token usage.

### 整合式狀態列（v0.4.0）

新增的宿主資訊顯示不呼叫模型，只讀取宿主快照與有逾時／快取限制的本機 Git 查詢。回報模式及網頁基準測試不變。v0.4.0 Node 測試紀錄為 26 項通過（含 16 項 CLI），採合成宿主快照；真實模型 Token A/B 與 Windows 整合頁腳視覺驗收仍須分開確認。參考[整合式狀態列](combined-statusline.md)。
