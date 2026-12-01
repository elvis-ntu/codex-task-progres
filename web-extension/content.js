// The page never receives the pairing capability or requests to arbitrary servers.
(async () => {
  const { threadFromUrl } = await import(chrome.runtime.getURL('thread.mjs'));
  const { createDock } = await import(chrome.runtime.getURL('dock.mjs'));
  const language = navigator.language.toLowerCase().startsWith('zh') ? 'zh-TW' : 'en';
  const dock = createDock(document, { language });
  let thread, last, observed, mode, wasBusy = false;
  // The extension popup can request only sanitized mounting diagnostics.
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id || message?.type !== 'composer-health') return false;
    respond(dock.diagnostic());
    return false;
  });
  const empty = (status, elapsed = 0, id = 'observed') =>
    ({ turnId: id, status, elapsed, tasks: [], completed: 0, hasUnknown: false, percent: null });
  const reset = next => {
    thread = next; last = observed = null; mode = null; wasBusy = false;
    dock.update(empty('unpaired'));
  };

  // Reattach on host re-render; do not read messages or use private site APIs.
  let frame = 0;
  const observer = new MutationObserver(() => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const current = threadFromUrl(location.href);
      if (current !== thread) reset(current);
      else dock.ensure();
    });
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  async function poll() {
    const current = threadFromUrl(location.href);
    if (current !== thread) reset(current);
    try {
      if (!current) { dock.update(empty('unpaired')); return; }
      const response = await chrome.runtime.sendMessage({ type: 'snapshot', thread: current });
      // Navigation must not display another thread's progress, even while a request is pending.
      if (threadFromUrl(location.href) !== current) { reset(threadFromUrl(location.href)); return; }
      if (!response?.paired) { reset(current); return; }
      if (mode !== response.mode) { reset(current); mode = response.mode; }
      const busy = [...document.querySelectorAll('[data-testid="stop-button"]')]
        .some(button => button.getBoundingClientRect().height > 0);
      const view = response.error ? null : response.snapshot;
      // A visible stop control establishes an observed timer, never a guessed count.
      if (busy && !wasBusy && (!view || view.turnId === last?.turnId || view.status !== 'running')) {
        observed = { started: Date.now(), suppressed: view?.turnId ?? last?.turnId };
      }
      if (observed && view && view.turnId !== observed.suppressed) observed = null;
      if (observed && !busy && wasBusy) observed.ended = Date.now();
      wasBusy = busy;
      if (response.error) {
        dock.update(last ? { ...last, status: 'unavailable' } : empty('unavailable'));
      } else if (observed) {
        const elapsed = Math.max(0, Math.floor(((observed.ended ?? Date.now()) - observed.started) / 1000));
        dock.update(empty(observed.ended ? (mode === 'eco' ? 'stopped' : 'unreported') : 'running', elapsed));
      } else {
        dock.update(view ?? empty('idle'));
      }
      if (view) last = view;
    } catch {
      if (threadFromUrl(location.href) === current) dock.update(last ? { ...last, status: 'unavailable' } : empty('unavailable'));
    } finally { setTimeout(poll, 1000); }
  }
  reset(threadFromUrl(location.href));
  void poll();
})().catch(() => {});
