// Only the visible composer is inspected. Never read chat history or submit a message.
(() => {
  let diagnostics = { stage: 'initializing' };
  let dockHealth = () => ({});
  // This reply contains only state, counts and layout metrics; no prompt text or pairing secrets.
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id || message?.type !== 'composer-health') return false;
    try { respond({ ...diagnostics, ...dockHealth() }); }
    catch { respond({ ...diagnostics, stage: 'diagnostic-error' }); }
    return false;
  });
  (async () => {
  const { threadFromUrl } = await import(chrome.runtime.getURL('thread.mjs'));
  const { createDock, findComposer, findComposerEditor } = await import(chrome.runtime.getURL('dock.mjs'));
  const { createTurnLifecycle, emptyProgress: empty } = await import(chrome.runtime.getURL('turn-lifecycle.mjs'));
  const turn = createTurnLifecycle({ clock: () => Date.now() });
  const language = navigator.language.toLowerCase().startsWith('zh') ? 'zh-TW' : 'en';
  const dock = createDock(document, { language });
  dockHealth = () => dock.diagnostic();
  diagnostics = { stage: 'ready' };
  const zh = language === 'zh-TW';
  const words = {
    prepare: zh ? '準備回報指令' : 'Prepare reporting instruction',
    waiting: zh ? '已配對；首次需送出回報指令並啟用 MCP。' : 'Paired; send the reporting instruction and enable MCP once.',
    prepared: zh ? '指令已準備或曾收到回報；若尚未送出，請確認後送出。' : 'Instruction prepared or a report was received. Review and send the draft if needed.',
  };
  let thread, binding, mode, localPrepared, composing = false, savedRetired = '';
  const retiredKey = id => 'ctp:retired-turns:' + id;
  function rememberRetired() {
    const ids = turn.retiredIds(), signature = ids.join(',');
    if (!thread || signature === savedRetired) return;
    savedRetired = signature;
    // Only opaque report IDs; never persist prompt text, task names or credentials.
    void chrome.storage.local.set({ [retiredKey(thread)]: ids }).catch(() => {});
  }
  document.addEventListener('compositionstart', () => { composing = true; }, true);
  document.addEventListener('compositionend', () => { composing = false; }, true);
  const reset = next => {
    dock.dispose(); thread = next; turn.reset();
    binding = mode = localPrepared = null; savedRetired = '';
    diagnostics = { stage: 'navigated' };
  };
  // Semantic controls, not opaque CSS classes or conversation history.
  const sendSelector = '[data-testid="send-button"], button[aria-label="Send prompt"], button[aria-label="Send message"], button[aria-label="Send"], button[aria-label="送出"], button[aria-label="傳送訊息"], button[aria-label="傳送提示"]';
  const stopSelector = '[data-testid="stop-button"], [data-testid="stop-generating-button"], button[aria-label="Stop streaming"], button[aria-label="Stop generating"], button[aria-label="Stop response"], button[aria-label="Stop"], button[aria-label="停止生成"], button[aria-label="停止產生"], button[aria-label="停止回應"], button[aria-label="停止"]';
  function visibleControls(selector) {
    const nodes = [...document.querySelectorAll(selector)].filter(node => {
      const box = node.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && !node.closest('[hidden], [aria-hidden="true"], dialog, [role="dialog"], [data-message-author-role], [data-testid^="conversation-turn"]');
    });
    // Ambiguous controls are scoped to the identified composer, not guessed.
    const root = findComposer(document);
    const scoped = root ? nodes.filter(node => root.contains(node)) : [];
    return scoped.length ? scoped : root && nodes.length === 1 ? nodes : [];
  }
  const busyNow = () => visibleControls(stopSelector).length > 0;
  const enabled = node => !node.disabled && node.getAttribute('aria-disabled') !== 'true';

  // Observe a trusted send action without intercepting, modifying or submitting it.
  // Typing a draft, Shift+Enter, IME confirmation and disabled controls do not reset.
  function onSend(event) {
    if (!event.isTrusted || !mode || !thread || threadFromUrl(location.href) !== thread || busyNow()) return;
    const editor = findComposerEditor(document);
    if (!editor) return;
    const buttons = visibleControls(sendSelector).filter(enabled);
    const target = event.target;
    const click = event.type === 'click' && buttons.some(button => button === target || button.contains?.(target));
    const enter = event.type === 'keydown' && event.key === 'Enter' && !event.repeat &&
      !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey && !event.isComposing &&
      event.keyCode !== 229 && !composing && editor.contains(target) && buttons.length > 0;
    const submit = event.type === 'submit' && target?.contains?.(editor);
    if ((click || enter || submit) && turn.begin('send')) {
      rememberRetired();
      dock.update(turn.snapshot(mode));
    }
  }
  for (const type of ['click', 'keydown', 'submit']) document.addEventListener(type, onSend, true);

  // A short response can start and stop between one-second polls. Observe host
  // control changes as well, but update only on a changed lifecycle state.
  let hostCheckQueued = false;
  const controlSelector = sendSelector + ', ' + stopSelector;
  const controlChanged = node => node?.nodeType === 1 && (node.matches(controlSelector) || node.querySelector(controlSelector));
  const observer = new MutationObserver(records => {
    if (hostCheckQueued || document.visibilityState === 'hidden' || !records.some(record =>
      record.type === 'attributes' ? controlChanged(record.target) :
        [...record.addedNodes, ...record.removedNodes].some(controlChanged))) return;
    hostCheckQueued = true;
    requestAnimationFrame(() => {
      hostCheckQueued = false;
      if (mode && thread && threadFromUrl(location.href) === thread && turn.observeBusy(busyNow())) {
        rememberRetired();
        dock.update(turn.snapshot(mode));
      }
    });
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true,
    attributeFilter: ['aria-label', 'data-testid', 'hidden', 'aria-hidden', 'disabled'] });
  const normalize = text => (text ?? '').replace(/\u200b/g, '').replace(/\s+/g, ' ').trim();
  function composerState() {
    const editor = findComposerEditor(document);
    const text = editor?.value ?? editor?.innerText ?? editor?.textContent ?? '';
    const active = document.activeElement;
    const focused = document.visibilityState === 'visible' && document.hasFocus() &&
      Boolean(editor && (active === document.body || active === editor || editor.contains(active)));
    const blank = Boolean(editor && (editor.isContentEditable || editor.tagName === 'TEXTAREA') &&
      !normalize(text) && !editor.querySelector('img, video, [contenteditable="false"]') && !composing);
    return { editor, focused, empty: blank, busy: busyNow() };
  }

  // Opt-in automatic preparation or a user-clicked fallback: only fill an empty
  // visible draft. The user must review and send it; never click Send or dispatch submit.
  function prepareDraft(current, prep, explicit = false) {
    if (threadFromUrl(location.href) !== current || binding !== prep.revision) return false;
    let state = composerState();
    if (!state.empty || state.busy || turn.pending() || document.visibilityState !== 'visible' ||
        !document.hasFocus() || (!explicit && !state.focused)) return false;
    state.editor.focus({ preventScroll: true });
    state = composerState();
    if (!state.empty || state.busy || !state.focused ||
        threadFromUrl(location.href) !== current) return false;
    try {
      document.execCommand('insertText', false, prep.instruction + '\n\n');
    } catch { return false; }
    const actual = state.editor.value ?? state.editor.innerText ?? state.editor.textContent ?? '';
    if (normalize(actual) !== normalize(prep.instruction)) return false;
    localPrepared = prep.revision;
    void chrome.runtime.sendMessage({ type: 'draft-prepared', thread: current, revision: prep.revision }).catch(() => {});
    return true;
  }

  async function poll() {
    const current = threadFromUrl(location.href);
    if (current !== thread) reset(current);
    try {
      if (document.visibilityState === 'hidden') return;
      if (!current) { diagnostics = { stage: 'no-thread-id' }; dock.update(empty('unpaired')); return; }
      const before = composerState();
      if (mode && turn.observeBusy(before.busy)) { rememberRetired(); dock.update(turn.snapshot(mode)); }
      const requestRevision = turn.revision();
      const response = await chrome.runtime.sendMessage({
        type: 'snapshot', thread: current, busy: before.busy, focused: before.focused, empty: before.empty,
      });
      // Navigation may happen while the worker reads another thread.
      if (threadFromUrl(location.href) !== current) { reset(null); return; }
      // A new send can race an in-flight read; discard that old read.
      if (requestRevision !== turn.revision()) return;
      diagnostics = { stage: 'poll', paired: response?.paired === true,
        relayError: response?.error === true, mode: response?.mode ?? null,
        reportStatus: response?.snapshot?.status ?? null,
        tasks: response?.snapshot?.tasks?.length ?? 0,
        completed: response?.snapshot?.completed ?? null,
        percent: response?.snapshot?.percent ?? null };
      if (!response?.paired) {
        if (binding !== 'unpaired') { dock.dispose(); turn.reset(); binding = 'unpaired'; mode = localPrepared = null; }
        if (response?.disabled) dock.dispose();
        else dock.update(empty(response?.error ? 'unavailable' : 'unpaired'));
        return;
      }
      if (binding !== response.binding) {
        dock.dispose(); turn.reset(); localPrepared = mode = null;
        // Keep stale reports suppressed after a browser reload, even when the
        // intervening message did not generate a new MCP report.
        try {
          const key = retiredKey(current);
          const saved = await chrome.storage.local.get(key);
          if (threadFromUrl(location.href) !== current) { reset(null); return; }
          turn.restoreRetired(saved[key]);
        } catch {}
        savedRetired = turn.retiredIds().join(',');
        binding = response.binding; mode = response.mode;
      }
      const busy = busyNow(), view = response.error ? null : response.snapshot;
      const prep = response.preparation;
      if (prep?.auto && localPrepared !== prep.revision && !response.error) prepareDraft(current, prep);
      const prepared = prep && (prep.prepared === prep.revision || localPrepared === prep.revision);
      const changed = prep && prep.prepared && prep.prepared !== prep.revision;
      const notice = prep && !busy && (!view || changed) && !response.error ? {
        text: prepared ? words.prepared : words.waiting,
        label: words.prepare,
        disabled: !composerState().empty,
        action: () => prepareDraft(current, prep, true),
      } : null;

      turn.receive(view, { busy, error: response.error === true });
      rememberRetired();
      const panel = turn.snapshot(mode);
      diagnostics.panelStatus = panel.status;
      diagnostics.panelTasks = panel.tasks.length;
      diagnostics.panelPercent = panel.percent;
      dock.update(panel, notice);
    } catch (error) {
      diagnostics = { ...diagnostics, stage: 'poll-error', errorType: error?.name ?? 'Error' };
      if (threadFromUrl(location.href) === current) {
        turn.receive(null, { busy: busyNow(), error: true });
        rememberRetired();
        dock.update(turn.snapshot(mode));
      }
    } finally { setTimeout(poll, 1000); }
  }
  void poll();
  })().catch(error => { diagnostics = { stage: 'initialization-error', errorType: error?.name ?? 'Error' }; });
})();
