import { mountComposerProgress } from './composer-progress.mjs';

const progress = mountComposerProgress(document.querySelector('[data-composer]'), { language: 'zh-TW' });
const status = document.querySelector('[data-preview-status]');
const context = document.querySelector('[data-context]');
const contextTokens = document.querySelector('[data-context-tokens]');
const fiveHour = document.querySelector('[data-five-hour]');
const reset = document.querySelector('[data-five-hour-reset]');
const weekly = document.querySelector('[data-weekly]');
const modePicker = document.querySelector('[data-mode-picker]');
const modeStatus = document.querySelector('[data-mode-status]');
const modeHelp = document.querySelector('#mode-help');
const modes = new Map([
  ['eco', '保留計時與原生計畫，省去額外進度回報。'],
  ['balanced', '先顯示任務清單，到主要里程碑時更新。'],
  ['detailed', '已驗證的子項計數有變化時就更新，例如 2/5。'],
]);
let savedMode;
const tokenCount = new Intl.NumberFormat('zh-TW');
const resetTime = new Intl.DateTimeFormat('zh-TW', {
  month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function limitLabel(window, now) {
  if (!window) return '尚無資料';
  if (window.resetsAt !== null && window.resetsAt <= now) return '等候更新';
  return `剩餘 ${window.remaining}%`;
}

function updateUsage(usage) {
  const now = Date.now();
  const current = usage?.context;
  context.textContent = current ? `已用 ${current.percent}%` : '尚無資料';
  contextTokens.hidden = !current;
  contextTokens.textContent = current
    ? `${tokenCount.format(current.used)} / ${tokenCount.format(current.capacity)} tokens` : '';
  const nextReset = usage?.fiveHour?.resetsAt;
  fiveHour.textContent = limitLabel(usage?.fiveHour, now);
  weekly.textContent = limitLabel(usage?.weekly, now);
  reset.hidden = !nextReset;
  reset.textContent = nextReset ? `${resetTime.format(nextReset)} 重置` : '';
}

async function refresh() {
  try {
    const response = await fetch('/progress');
    if (!response.ok) throw new Error('Progress read failed');
    const snapshot = await response.json();
    progress.update(snapshot);
    updateUsage(snapshot?.usage);
    status.textContent = snapshot ? '' : '等候回合開始';
  } catch {
    status.textContent = '暫時無法讀取本機進度';
  } finally {
    setTimeout(refresh, 1000);
  }
}

function showMode(mode) {
  if (!modes.has(mode)) throw new Error('Unrecognized mode');
  modePicker.querySelector(`input[value="${mode}"]`).checked = true;
  modeHelp.textContent = modes.get(mode);
  savedMode = mode;
}

function showModeStatus(message, failed = false) {
  modeStatus.textContent = message;
  modeStatus.toggleAttribute('data-error', failed);
}

async function loadMode() {
  try {
    const response = await fetch('/mode');
    if (!response.ok) throw new Error('Could not read mode');
    showMode((await response.json()).mode);
    showModeStatus('套用於後續本機多步驟工作。');
    modePicker.disabled = false;
  } catch {
    showModeStatus('無法讀取模式，請重新載入。', true);
  }
}

modePicker.addEventListener('change', async event => {
  const input = event.target;
  if (!modes.has(input.value) || input.value === savedMode) return;
  modePicker.disabled = true;
  showModeStatus('儲存中…');
  try {
    const response = await fetch('/mode', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Task-Progress-Mode': '1' },
      body: JSON.stringify({ mode: input.value }),
    });
    if (!response.ok) throw new Error('Could not save mode');
    showMode((await response.json()).mode);
    showModeStatus('已儲存，套用於後續本機多步驟工作。');
  } catch {
    showMode(savedMode);
    showModeStatus('儲存失敗，請再試一次。', true);
  } finally {
    modePicker.disabled = false;
  }
});

void loadMode();
void refresh();
