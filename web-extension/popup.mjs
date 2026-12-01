import { threadFromUrl, storageKey, serverOrigin, channelPattern } from './thread.mjs';
import { normalizeMode, needsRelay, reportingInstruction } from './mode.mjs';
import { mountComposerProgress } from './composer-progress.mjs';
import { createPanelModel, readPairSnapshot } from './sidepanel-model.mjs';

const byId = id => document.getElementById(id);
const status = byId('status'), liveStatus = byId('live-status');
const origin = byId('origin'), mode = byId('mode'), instruction = byId('instruction');
const progress = mountComposerProgress(byId('anchor'), { language: 'zh-TW' });
const model = createPanelModel();
const { id: windowId } = await chrome.windows.getCurrent();
let active, saved, loaded = false, epoch = 0;

function syncControls() {
  mode.disabled = !active;
  origin.disabled = !active || !needsRelay(mode.value);
  byId('pair').disabled = !active;
  byId('copy').disabled = !active || !instruction.value;
  byId('unlink').disabled = !active || !saved;
}

function show(pair) {
  saved = pair;
  mode.value = normalizeMode(pair?.mode);
  origin.value = pair?.origin ?? 'http://127.0.0.1:8789';
  instruction.value = pair ? reportingInstruction(mode.value, pair.channel) : '';
  status.textContent = !active ? '' : !pair ? '本對話尚未配對。' :
    needsRelay(mode.value) ? '已配對；請在首次配對或切換模式時貼上指令。' :
      'Eco 已啟用；不需要回報服務。';
  syncControls();
}

// Invalidate immediately on navigation, so an old async response cannot display another thread's tasks.
function reset() {
  epoch++;
  active = null;
  loaded = false;
  model.reset();
  progress.update(null);
  byId('context').textContent = '請開啟已建立的 ChatGPT 對話。';
  liveStatus.textContent = '等待配對';
  show(null);
}
reset();

chrome.tabs.onActivated.addListener(info => { if (info.windowId === windowId) reset(); });
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (active?.tabId === tabId && (change.url || change.status === 'loading')) reset();
});
chrome.tabs.onRemoved.addListener(tabId => { if (active?.tabId === tabId) reset(); });
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && active && changes[active.key]) {
    epoch++;
    loaded = false;
    model.reset();
    progress.update(null);
    liveStatus.textContent = '重新讀取設定';
  }
});

mode.addEventListener('change', () => {
  instruction.value = '';
  status.textContent = '請儲存新模式。';
  syncControls();
});

byId('pair').addEventListener('click', async () => {
  const context = active;
  if (!context) return;
  const selected = normalizeMode(mode.value);
  try {
    let pair = { mode: selected };
    if (needsRelay(selected)) {
      const value = serverOrigin(origin.value.trim());
      if (!value) { status.textContent = '請輸入 HTTPS 根網址或本機 http://127.0.0.1:8789。'; return; }
      const url = new URL(value);
      if (!await chrome.permissions.request({ origins: [url.protocol + '//' + url.hostname + '/*'] })) {
        status.textContent = '未授權進度服務連線。'; return;
      }
      if (active !== context) return;
      const channel = saved?.origin === value && channelPattern.test(saved.channel ?? '') ? saved.channel :
        [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('');
      pair = { origin: value, channel, mode: selected };
    }
    if (active !== context) return;
    await chrome.storage.local.set({ [context.key]: pair });
    if (active === context) show(pair);
  } catch { if (active === context) status.textContent = '儲存失敗，請確認擴充套件權限。'; }
});
byId('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(instruction.value); status.textContent = '已複製指令；請貼入此對話一次。'; }
  catch { instruction.focus(); instruction.select(); status.textContent = '請手動複製選取的指令。'; }
});
byId('unlink').addEventListener('click', async () => {
  const context = active;
  if (!context) return;
  await chrome.storage.local.remove(context.key);
  if (active === context) show(null);
});

async function observeBusy(context) {
  try {
    const reply = await chrome.tabs.sendMessage(context.tabId, { type: 'observe-progress', thread: context.thread }, { frameId: 0 });
    return typeof reply?.busy === 'boolean' ? reply.busy : null;
  } catch { return null; } // The page may need a refresh; never invent a stop or completion.
}

async function poll() {
  let generation = epoch;
  try {
    const [tab] = await chrome.tabs.query({ active: true, windowId });
    if (generation !== epoch) return;
    const thread = threadFromUrl(tab?.url);
    if (!thread) { if (active) reset(); return; }
    if (active?.thread !== thread || active?.tabId !== tab.id) {
      reset();
      active = { tabId: tab.id, thread, key: storageKey(thread) };
      generation = epoch;
      byId('context').textContent = '目前 ChatGPT 對話 · 獨立進度側欄';
    }
    const context = active;
    if (!loaded) {
      const pair = (await chrome.storage.local.get(context.key))[context.key];
      if (generation !== epoch) return;
      loaded = true;
      show(pair);
      // Keep setup open until the user copies the pairing instruction.
    }
    if (!saved) { liveStatus.textContent = '請先選擇回報模式並配對'; return; }
    const [result, busy] = await Promise.all([readPairSnapshot(saved), observeBusy(context)]);
    if (generation !== epoch || active !== context) return;
    const view = model.update({ ...result, busy });
    progress.update(view);
    liveStatus.textContent = result.error ? '進度服務連線失敗；不會推測進度。' :
      view ? '' : result.mode === 'eco' ? '等待可觀測的工作開始' : '等待已配對的 MCP 回報';
  } catch {
    if (generation === epoch) {
      progress.update(model.update({ error: true, mode: saved?.mode }));
      liveStatus.textContent = '暫時無法讀取進度';
    }
  } finally { setTimeout(poll, 1000); }
}
void poll();
