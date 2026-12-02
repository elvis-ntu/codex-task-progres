import { mountComposerProgress } from './composer-progress.mjs';

// The form belongs to the host's composer dock, not to the scrolling message history.
export function findComposer(doc) {
  for (const input of doc.querySelectorAll('#prompt-textarea')) {
    const form = input.closest('form');
    if (form && form.getBoundingClientRect().height > 0) return form;
  }
  return null;
}
export function createDock(doc, { language = 'zh-TW' } = {}) {
  let form, mounted, notice, noticeText, noticeButton, onPrepare;
  function dispose() {
    mounted?.dispose();
    mounted = null;
    form = notice = noticeText = noticeButton = onPrepare = null;
  }
  return {
    update(snapshot, setupNotice = null) {
      const next = findComposer(doc);
      if (next !== form || (mounted && !form?.previousElementSibling?.classList.contains('ctp-progress'))) {
        dispose();
        if (next) {
          form = next;
          mounted = mountComposerProgress(form, { language });
          const panel = form.previousElementSibling;
          panel.classList.add('ctp-extension-dock');
          notice = doc.createElement('div');
          notice.className = 'ctp-setup-notice';
          notice.hidden = true;
          noticeText = doc.createElement('span');
          noticeButton = doc.createElement('button');
          noticeButton.type = 'button';
          noticeButton.addEventListener('click', () => onPrepare?.());
          notice.append(noticeText, noticeButton);
          panel.append(notice);
        }
      }
      mounted?.update(snapshot);
      if (notice) {
        notice.hidden = !setupNotice;
        onPrepare = setupNotice?.action;
        if (setupNotice) {
          if (noticeText.textContent !== setupNotice.text) noticeText.textContent = setupNotice.text;
          if (noticeButton.textContent !== setupNotice.label) noticeButton.textContent = setupNotice.label;
          noticeButton.disabled = Boolean(setupNotice.disabled);
        }
      }
    },
    dispose,
  };
}
