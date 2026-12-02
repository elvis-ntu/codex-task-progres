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
  const { createDock, findComposerEditor } = await import(chrome.runtime.getURL('dock.mjs'));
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
  let thread, binding, last, observed, mode, localPrepared, wasBusy = false, composing = false;
  document.addEventListener('compositionstart', () => { composing = true; }, true);
  document.addEventListener('compositionend', () => { composing = false; }, true);
  const empty = (status, elapsed = 0, id = 'observed') =>
    ({ turnId: id, status, elapsed, tasks: [], completed: 0, hasUnknown: false, percent: null });
  const reset = next => {
    dock.dispose(); thread = next; last = observed = null;
    binding = mode = localPrepared = null; wasBusy = false;
    diagnostics = { stage: 'navigated' };
  };
  const busyNow = () => [...document.querySelectorAll('[data-testid="stop-button"]')]
    .some(button => button.getBoundingClientRect().height > 0);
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
    if (!state.empty || state.busy || document.visibilityState !== 'visible' ||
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
      const response = await chrome.runtime.sendMessage({
        type: 'snapshot', thread: current, busy: before.busy, focused: before.focused, empty: before.empty,
      });
      // Navigation may happen while the worker reads another thread.
      if (threadFromUrl(location.href) !== current) { reset(null); return; }
      diagnostics = { stage: 'poll', paired: response?.paired === true,
        relayError: response?.error === true, mode: response?.mode ?? null,
        reportStatus: response?.snapshot?.status ?? null,
        tasks: response?.snapshot?.tasks?.length ?? 0,
        completed: response?.snapshot?.completed ?? null,
        percent: response?.snapshot?.percent ?? null };
      if (!response?.paired) {
        if (binding !== 'unpaired') { dock.dispose(); last = observed = null; binding = 'unpaired'; localPrepared = null; wasBusy = false; }
        if (response?.disabled) dock.dispose();
        else dock.update(empty(response?.error ? 'unavailable' : 'unpaired'));
        return;
      }
      if (binding !== response.binding) { dock.dispose(); last = observed = null; localPrepared = null; wasBusy = false; binding = response.binding; mode = response.mode; }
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

      // The host stop control can establish a timer but cannot establish task counts.
      if (busy && !wasBusy && (!view || view.turnId === last?.turnId)) {
        observed = { started: Date.now(), suppressed: view?.turnId ?? last?.turnId };
      }
      if (observed && view && view.turnId !== observed.suppressed) observed = null;
      if (observed && !busy && wasBusy) observed.ended = Date.now();
      wasBusy = busy;
      if (response.error) {
        dock.update(last ? { ...last, status: 'unavailable' } : empty('unavailable'));
      } else if (observed) {
        const elapsed = Math.max(0, Math.floor(((observed.ended ?? Date.now()) - observed.started) / 1000));
        dock.update(empty(observed.ended ? (mode === 'eco' ? 'stopped' : 'unreported') : 'running', elapsed), notice);
      } else {
        dock.update(view ?? empty(mode === 'eco' ? 'stopped' : 'waiting'), notice);
      }
      if (view) last = view;
    } catch (error) {
      diagnostics = { ...diagnostics, stage: 'poll-error', errorType: error?.name ?? 'Error' };
      if (threadFromUrl(location.href) === current) dock.update(last ? { ...last, status: 'unavailable' } : empty('unavailable'));
    } finally { setTimeout(poll, 1000); }
  }
  void poll();
  })().catch(error => { diagnostics = { stage: 'initialization-error', errorType: error?.name ?? 'Error' }; });
})();
