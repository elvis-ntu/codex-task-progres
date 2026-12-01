# Token 使用效率

## 目標與不變條件

面板仍常駐，計時與渲染不呼叫模型。使用原生計畫或增量回報，不以時間推估百分比；只有全部完成才 100%。模型是否回報及訂閱額度由宿主決定。

## 模式

| Mode | CLI | Web |
| --- | --- | --- |
| Eco | 原生計畫 + 本機計時；移除額外提示 | 觀測宿主工作計時；不讀遠端 MCP 進度 |
| Balanced | 在既有計畫的主要里程碑附計數 | 初始、主要階段改變、結束；增量 |
| Detailed | 必要時使用 reporter 計數 | 驗證子項數量或狀態變更時增量 |

Web 模式由擴充套件選擇並儲存，Balanced 為配對預設；CLI 由使用者 AGENTS.md 指引選擇回報策略（詳見 REPORTING.md）。Eco 要取消選用額外 MCP/skill 才能避免工具定義成本；不保證原本的 AI 工作本身不使用 Token。

## 可重複的資料量比較

執行 `npm run benchmark:progress`。使用同一組 10 任務、每任務 5 個已驗證單位，所有非 Eco 模式皆驗證最終 10/10 與 100%。

| Scenario | Calls | Compact JSON argument bytes |
| --- | ---: | ---: |
| Legacy full | 53 | 49029 |
| Detailed delta | 52 | 13866 |
| Balanced delta | 12 | 4222 |
| Eco | 0 | 0 |

Detailed 對比 legacy 在相近回報頻率下降約 72%；Balanced 約 91%，其中含刻意降低回報頻率，不能當成相同時間解析度。這是實測資料量，不是 Token、帳單或額度。若要使用自己的 tokenizer，可以用 `node scripts/progress-payload-benchmark.mjs --json` 輸出合成請求，逐筆 tokenization；不可對合併的全部 JSON 一次 tokenize 而當成模型的真實輸入量。

## 真實 Codex Token A/B

1. 使用相同模型、推理等級、專案快照、相同指令，開兩個全新的本機 Codex 對話。A 停用額外回報工具及指引，B 選定模式；其餘工具保持相同。
2. 各自完成相同工作並記下對應的 rollout JSONL（`CODEX_HOME/sessions` 下；不要上傳含對話的檔案）。
3. 在本機執行 `node scripts/compare-codex-usage.mjs <off.jsonl> <on.jsonl>`。工具只讀 `token_count.info.total_token_usage` 的最新累計數，輸出 input/cached input/output/reasoning/total，沒有相容事件會明確失敗。快取、推理可能為其他欄位的子集，不可重複相加。
4. 建議至少重複三輪並交錯順序，控制任務完成品質及工作量，分開記錄快取與實際回報次數。不同模型輸出、上下文、額度結算使單輪差值不構成因果證明。

目前已實作比較工具與確定性資料量測試，尚無真實模型 A/B 結果；勿將 72% 或 91% 宣稱為 AI Token 節省率。
