// Eco never needs a reporting tool. Balanced and Detailed differ in cadence, not truthfulness.
export function normalizeMode(mode) {
  return ['eco', 'balanced', 'detailed'].includes(mode) ? mode : 'balanced';
}
export function needsRelay(mode) {
  return normalizeMode(mode) !== 'eco';
}
export function reportingInstruction(mode, channel) {
  mode = normalizeMode(mode);
  if (mode === 'eco') return '本對話使用 Eco：停止額外的 report_task_progress 與 show_task_progress 呼叫；照常執行工作。';
  if (!/^[0-9a-f]{64}$/.test(channel ?? '')) return '';
  const cadence = mode === 'detailed'
    ? '任務狀態或可驗證子項計數改變才回報；合併同時變更。'
    : '只在主要里程碑轉換或結束時回報；不逐個子項回報。';
  return [
    '本對話啟用 Task Progress（' + mode + '），只用已配對的 report_task_progress 工具：',
    channel,
    '若此訊息包含實際工作需求，請直接執行，不要另外回覆配對確認。',
    '簡單問答不呼叫。多步驟工作以新 turnId、sequence=0、running 與初始任務清單開始；之後 sequence 遞增，patch=true 只傳變動任務，標題沿用。需要重排/刪除時 patch=false 傳完整清單。' + cadence,
    '結束時用 ended/interrupted、patch=true，tasks 可為空；不得假造計數。不插入進度卡或在一般回覆揭露金鑰。',
  ].join('\n');
}
