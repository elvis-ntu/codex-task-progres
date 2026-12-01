import { mountComposerProgress } from './composer-progress.mjs';

const progress = mountComposerProgress(document.querySelector('[data-composer]'), { language: 'zh-TW' });
const status = document.querySelector('[data-preview-status]');

async function refresh() {
  try {
    const response = await fetch('/progress');
    if (!response.ok) throw new Error('Progress read failed');
    const snapshot = await response.json();
    progress.update(snapshot);
    status.textContent = snapshot ? '' : '等候回合開始';
  } catch {
    status.textContent = '暫時無法讀取本機進度';
  } finally {
    setTimeout(refresh, 1000);
  }
}

void refresh();
