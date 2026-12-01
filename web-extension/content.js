// The page never receives the pairing capability or requests to arbitrary servers.
(async () => {
  const { threadFromUrl } = await import(chrome.runtime.getURL('thread.mjs'));
  const { createDock } = await import(chrome.runtime.getURL('dock.mjs'));
  const language = navigator.language.toLowerCase().startsWith('zh') ? 'zh-TW' : 'en';
  const dock = createDock(document, { language });
  let thread, last, observed, mode, wasBusy = false;
  const empty = (status, elapsed, id = 'observed') =>
    ({ turnId: id, status, elapsed, tasks: [], completed: 0, hasUnknown: false, percent: null });
  const reset = next => { dock.dispose(); thread = next; last = observed = null; mode = null; wasBusy = false; };

  async function poll() {
    const current = threadFromUrl(location.href);
    if (current !== thread) reset(current);
    try {
      if (!current) return;
      const response = await chrome.runtime.sendMessage({ type: 'snapshot', thread: current });
      // A navigation may happen while the worker is reading another thread.
      if (threadFromUrl(location.href) !== current) { reset(null); return; }
      if (!response?.paired) { reset(current); return; }
      if (mode !== response.mode) { reset(current); mode = response.mode; }
      const busy = [...document.querySelectorAll('[data-testid="stop-button"]')]
        .some(button => button.getBoundingClientRect().height > 0);
      const view = response.error ? null : response.snapshot;
      // A visible host stop control can establish a working timer before the first MCP report.
      // It cannot establish task counts. Suppress a stale previous turn until the new report arrives.
      if (busy && !wasBusy && (!view || view.turnId === last?.turnId || view.status !== 'running')) {
        observed = { started: Date.now(), suppressed: view?.turnId ?? last?.turnId };
      }
      if (observed && view && view.turnId !== observed.suppressed) observed = null;
      if (observed && !busy && wasBusy) observed.ended = Date.now();
      wasBusy = busy;
      if (response.error) {
        dock.update(last ? { ...last, status: 'unavailable' } : empty('unavailable', 0));
      } else if (observed) {
        const elapsed = Math.max(0, Math.floor(((observed.ended ?? Date.now()) - observed.started) / 1000));
        dock.update(empty(observed.ended ? (mode === 'eco' ? 'stopped' : 'unreported') : 'running', elapsed));
      } else {
        dock.update(view);
      }
      if (view) last = view;
    } catch {
      if (threadFromUrl(location.href) === current) dock.update(last ? { ...last, status: 'unavailable' } : null);
    } finally { setTimeout(poll, 1000); }
  }
  void poll();
})().catch(() => {});
