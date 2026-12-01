import { threadFromUrl, storageKey, serverOrigin, channelPattern } from './thread.mjs';
import { normalizeMode, needsRelay, reportingInstruction } from './mode.mjs';
const byId = id => document.getElementById(id);
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const thread = threadFromUrl(tab?.url);
const status = byId('status');
// Diagnostics are independent of pairing and never include a capability.
const health = byId('health');
try {
  const info = await chrome.tabs.sendMessage(tab.id, { type: 'composer-health' }, { frameId: 0 });
  health.textContent = 'Composer: ' + info.kind + ' | editors: ' + info.candidates + ' | mounted: ' + info.mounted + ' | visible: ' + info.visible;
  byId('copy-health').disabled = false;
  byId('copy-health').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(info, null, 2)); health.textContent += ' | copied'; }
    catch { health.textContent = JSON.stringify(info); }
  });
} catch { health.textContent = 'Composer: content script not reachable; refresh this ChatGPT tab.'; }
const controls = ['mode', 'origin', 'pair', 'copy', 'unlink'];
if (!thread) {
  status.textContent = '請先開啟已建立的 ChatGPT 對話。';
  controls.forEach(id => { byId(id).disabled = true; });
} else {
  const key = storageKey(thread);
  const instruction = byId('instruction');
  const origin = byId('origin');
  const mode = byId('mode');
  let saved = (await chrome.storage.local.get(key))[key];
  function syncMode() { origin.disabled = !needsRelay(mode.value); }
  function show(pair) {
    saved = pair;
    mode.value = normalizeMode(pair?.mode);
    origin.value = pair?.origin ?? 'http://127.0.0.1:8789';
    syncMode();
    instruction.value = pair ? reportingInstruction(mode.value, pair.channel) : '';
    status.textContent = !pair ? '本對話尚未啟用。' : needsRelay(mode.value)
      ? '已儲存模式；若首次配對或切換模式，請貼上指令並啟用 MCP 工具。'
      : 'Eco 已啟用；無需遠端服務。若先前已配對，請停止舊回報並取消選用 MCP 工具。';
    byId('copy').disabled = !instruction.value;
    byId('unlink').disabled = !pair;
  }
  show(saved);
  mode.addEventListener('change', () => {
    syncMode();
    instruction.value = '';
    byId('copy').disabled = true;
    status.textContent = '請儲存新模式。';
  });
  byId('pair').addEventListener('click', async () => {
    const selected = normalizeMode(mode.value);
    try {
      if (!needsRelay(selected)) {
        const pair = { mode: selected };
        await chrome.storage.local.set({ [key]: pair });
        show(pair);
        return;
      }
      const value = serverOrigin(origin.value.trim());
      if (!value) { status.textContent = '請輸入 HTTPS 服務的根網址（測試可用 http://127.0.0.1）。'; return; }
      const url = new URL(value);
      const pattern = url.protocol + '//' + url.hostname + '/*';
      if (!await chrome.permissions.request({ origins: [pattern] })) {
        status.textContent = '未授權服務連線。'; return;
      }
      // Keep the same channel when only the reporting cadence changes.
      const channel = saved?.origin === value && channelPattern.test(saved.channel ?? '') ? saved.channel :
        [...crypto.getRandomValues(new Uint8Array(32))].map(byte => byte.toString(16).padStart(2, '0')).join('');
      const pair = { origin: value, channel, mode: selected };
      await chrome.storage.local.set({ [key]: pair });
      show(pair);
    } catch { status.textContent = '設定失敗，請確認瀏覽器的擴充套件權限。'; }
  });
  byId('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(instruction.value); status.textContent = '已複製模式指令。'; }
    catch { instruction.focus(); instruction.select(); status.textContent = '請手動複製選取的指令。'; }
  });
  byId('unlink').addEventListener('click', async () => {
    await chrome.storage.local.remove(key); show(null);
  });
}
