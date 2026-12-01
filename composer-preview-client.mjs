import { mountComposerProgress } from './composer-progress.mjs';

const progress = mountComposerProgress(document.querySelector('[data-composer]'), { language: 'zh-TW' });
const status = document.querySelector('[data-preview-status]');
const context = document.querySelector('[data-context]');
const contextTokens = document.querySelector('[data-context-tokens]');
const fiveHour = document.querySelector('[data-five-hour]');
const reset = document.querySelector('[data-five-hour-reset]');
const weekly = document.querySelector('[data-weekly]');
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

void refresh();
