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
  let form, mounted;
  function dispose() {
    mounted?.dispose();
    mounted = null;
    form = null;
  }
  return {
    update(snapshot) {
      const next = findComposer(doc);
      if (next !== form || (mounted && !form?.previousElementSibling?.classList.contains('ctp-progress'))) {
        dispose();
        if (next) {
          form = next;
          mounted = mountComposerProgress(form, { language });
          form.previousElementSibling.classList.add('ctp-extension-dock');
        }
      }
      mounted?.update(snapshot);
    },
    dispose,
  };
}
