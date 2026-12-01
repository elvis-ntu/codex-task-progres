import { mountComposerProgress } from './composer-progress.mjs';

// Find the visible composer, not a message editor. Fail closed if the host changes its markup.
export function findComposer(doc) {
  for (const input of doc.querySelectorAll('#prompt-textarea')) {
    if (input.getBoundingClientRect().height <= 0) continue;
    const anchor = [input.closest('form'), input.closest('[data-testid="composer-root"]')]
      .find(el => el?.parentElement && el.getBoundingClientRect().height > 0);
    if (anchor) return anchor;
  }
  return null;
}

export function createDock(doc, { language = 'zh-TW' } = {}) {
  let anchor, mounted, latest;
  function dispose() {
    mounted?.dispose();
    mounted = null;
    anchor = null;
  }
  // A host re-render may remove the panel or recreate the input. Reattach without polling the model.
  function ensure() {
    const next = findComposer(doc);
    if (next === anchor && mounted && anchor.previousElementSibling?.classList.contains('ctp-extension-dock')) return false;
    dispose();
    if (!next) return false;
    anchor = next;
    mounted = mountComposerProgress(anchor, { language });
    anchor.previousElementSibling.classList.add('ctp-extension-dock');
    mounted.update(latest);
    return true;
  }
  return {
    ensure,
    update(snapshot) {
      latest = snapshot;
      if (!ensure()) mounted?.update(snapshot);
    },
    dispose() { latest = null; dispose(); },
  };
}
