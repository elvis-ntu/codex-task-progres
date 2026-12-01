import { threadFromUrl, storageKey, serverOrigin } from './thread.mjs';
const byId = id => document.getElementById(id);
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const thread = threadFromUrl(tab?.url);
const status = byId('status');
const controls = ['origin', 'pair', 'copy', 'unlink'];
if (!thread) {
  status.textContent = '請先開啟一個已建立的 ChatGPT 對話，再設定配對。';
  controls.forEach(id => { byId(id).disabled = true; });
} else {
  const key = storageKey(thread);
  const instruction = byId('instruction');
  const origin = byId('origin');
  const existing = (await chrome.storage.local.get(key))[key];
  function show(pair) {
    origin.value = pair?.origin ?? '';
    instruction.value = pair ? [
      '本對話啟用 Task Progress 常駐面板。僅將以下金鑰交給我已連接的 report_task_progress 工具：',
      pair.channel,
      '每次新要求先以新的 turnId、sequence=0、status=running、tasks=[] 回報；之後在完成可驗證的工作時遞增 sequence 並回報完整任務列表。總量不明時省略 count。回覆完成前必須回報 ended 或 interrupted，保留未完成項。不要插入進度卡或把金鑰寫在一般回覆中。只回報簡短任務名稱。',
    ].join('\n') : '';
    status.textContent = pair ? '已儲存配對；請將指令貼到此對話並啟用 MCP 工具。' : '本對話尚未配對。';
    byId('copy').disabled = !pair;
    byId('unlink').disabled = !pair;
  }
  show(existing);
  byId('pair').addEventListener('click', async () => {
    const value = serverOrigin(origin.value.trim());
    if (!value) { status.textContent = '請輸入 HTTPS 服務的根網址（測試可用 http://127.0.0.1）。'; return; }
    const url = new URL(value);
    const pattern = url.protocol + '//' + url.hostname + '/*';
    try {
      if (!await chrome.permissions.request({ origins: [pattern] })) {
        status.textContent = '未授權服務連線。'; return;
      }
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      const channel = [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
      const pair = { origin: value, channel };
      await chrome.storage.local.set({ [key]: pair });
      show(pair);
    } catch { status.textContent = '配對失敗，請確認瀏覽器的擴充套件權限。'; }
  });
  byId('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(instruction.value); status.textContent = '已複製配對指令。'; }
    catch { instruction.focus(); instruction.select(); status.textContent = '請手動複製選取的指令。'; }
  });
  byId('unlink').addEventListener('click', async () => {
    await chrome.storage.local.remove(key); show(null);
  });
}
