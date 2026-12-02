import { mountComposerProgress } from './composer-progress.mjs';

const editorSelector = '#prompt-textarea, .ProseMirror[role="textbox"], [contenteditable="true"][role="textbox"]';
const excluded = 'dialog, [role="dialog"], [data-message-author-role], [data-testid^="conversation-turn"]';
const controls = 'button, [role="button"], input[type="submit"]';
const visible = el => {
  if (!el?.getBoundingClientRect || el.closest('[hidden], [aria-hidden="true"]')) return false;
  const r = el.getBoundingClientRect();
  const win = el.ownerDocument.defaultView;
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 &&
    r.top < win.innerHeight && r.left < win.innerWidth && win.getComputedStyle(el).visibility === 'visible';
};

// Insert a sibling only in a layout that stacks it above the composer.
// Never use a guessed ancestor index, opaque host class, or fixed overlay.
function verticalParent(el) {
  const parent = el.parentElement;
  if (!parent || ['BODY', 'HTML'].includes(parent.tagName)) return false;
  const s = el.ownerDocument.defaultView.getComputedStyle(parent);
  return ['block', 'flow-root'].includes(s.display) ||
    (['flex', 'inline-flex'].includes(s.display) && s.flexDirection === 'column');
}

export function inspectComposer(doc) {
  const editors = [...doc.querySelectorAll(editorSelector)].filter(el => visible(el) && !el.closest(excluded));
  const legacy = editors.filter(el => el.getAttribute('id') === 'prompt-textarea');
  const eligible = legacy.length === 1 ? legacy : editors;
  if (eligible.length !== 1) return { anchor: null, candidates: editors.length, kind: eligible.length ? 'ambiguous' : 'missing-editor' };
  const editor = eligible[0];
  const known = [editor.closest('form'), editor.closest('[data-testid="composer-root"]')].find(el => visible(el) && verticalParent(el));
  if (known) return { anchor: known, editor, candidates: editors.length, kind: 'known-root' };

  // The newer host exposes an ID-less ProseMirror textbox under DIV wrappers.
  // Find a compact ancestor enclosing both editor and visible composer controls.
  // Stop before page-level regions, and fail closed on an uncertain layout.
  const r = editor.getBoundingClientRect();
  const trace = [];
  for (let el = editor.parentElement, depth = 0; el && depth < 16; el = el.parentElement, depth++) {
    if (['BODY', 'HTML', 'MAIN'].includes(el.tagName) || el.matches('[role="main"]')) break;
    const box = el.getBoundingClientRect();
    const compact = visible(el) && box.width + 2 >= r.width && box.width <= r.width + Math.max(400, r.width) &&
        box.height <= Math.max(320, r.height + 220) && box.top <= r.top + 2 && box.bottom >= r.bottom - 2;
    const vertical = verticalParent(el);
    const buttons = compact ? [...el.querySelectorAll(controls)].filter(b => visible(b) && !b.closest(editorSelector)).length : 0;
    const style = el.parentElement ? doc.defaultView.getComputedStyle(el.parentElement) : null;
    // Structural metrics only; no host class names, message text, URLs or credentials.
    trace.push({ depth, tag: el.tagName, width: Math.round(box.width), height: Math.round(box.height),
      parentLayout: style?.display, parentDirection: style?.flexDirection, compact, vertical, buttons });
    if (compact && vertical && buttons > 0) return { anchor: el, editor, candidates: editors.length, kind: 'semantic-root', trace };
  }
  return { anchor: null, candidates: editors.length, kind: 'missing-root', trace };
}
export const findComposer = doc => inspectComposer(doc).anchor;

export const findComposerEditor = doc => inspectComposer(doc).editor ?? null;

export function createDock(doc, { language = 'zh-TW' } = {}) {
  let anchor, mounted, latest = null, latestNotice = null;
  let notice, noticeText, noticeButton, onPrepare;
  let detection = { candidates: 0, kind: 'not-started' };
  function unmount() {
    mounted?.dispose();
    mounted = null;
    anchor = notice = noticeText = noticeButton = onPrepare = null;
  }
  function updateNotice() {
    if (!mounted) return;
    if (!notice && latestNotice) {
      const panel = anchor.previousElementSibling;
      notice = doc.createElement('div');
      notice.className = 'ctp-setup-notice';
      noticeText = doc.createElement('span');
      noticeButton = doc.createElement('button');
      noticeButton.type = 'button';
      noticeButton.addEventListener('click', () => onPrepare?.());
      notice.append(noticeText, noticeButton);
      panel.append(notice);
    }
    if (!notice) return;
    notice.hidden = !latestNotice;
    onPrepare = latestNotice?.action;
    if (latestNotice) {
      if (noticeText.textContent !== latestNotice.text) noticeText.textContent = latestNotice.text;
      if (noticeButton.textContent !== latestNotice.label) noticeButton.textContent = latestNotice.label;
      noticeButton.disabled = Boolean(latestNotice.disabled);
    }
  }
  // Restore the panel when the host recreates the composer, including ID-less editors.
  function ensure() {
    const { anchor: next, editor, ...info } = inspectComposer(doc);
    detection = info;
    if (latest == null) { if (mounted) unmount(); return false; }
    if (next === anchor && mounted && anchor.previousElementSibling?.classList.contains('ctp-extension-dock')) return false;
    unmount();
    if (!next) return false;
    anchor = next;
    mounted = mountComposerProgress(anchor, { language });
    anchor.previousElementSibling.classList.add('ctp-extension-dock');
    mounted.update(latest);
    updateNotice();
    return true;
  }
  return {
    ensure,
    update(snapshot, setupNotice = null) {
      latest = snapshot;
      latestNotice = setupNotice;
      if (!ensure()) { mounted?.update(snapshot); updateNotice(); }
    },
    diagnostic() {
      const { anchor: detectedAnchor, editor, ...info } = inspectComposer(doc);
      const panel = anchor?.previousElementSibling;
      const exists = !!panel?.classList.contains('ctp-extension-dock');
      return { ...info, mounted: exists, visible: exists && visible(panel) };
    },
    dispose() { latest = latestNotice = null; unmount(); },
  };
}
