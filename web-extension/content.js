// Inspect the composer and, immediately after a trusted send, match only our own
// pairing marker in the newest rendered user message. Never submit a message.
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
  const { contextFromUrl, isNewChatUrl, isDraftContext, instructionEcho } = await import(chrome.runtime.getURL('session-flow.mjs'));
  const { createDock, findComposer, findComposerEditor } = await import(chrome.runtime.getURL('dock.mjs'));
  const { createTurnLifecycle, emptyProgress: empty } = await import(chrome.runtime.getURL('turn-lifecycle.mjs'));
  const { createNativeClaimGuard } = await import(chrome.runtime.getURL('native-bridge.mjs'));
  const nativeClaimGuard = createNativeClaimGuard();
  const turn = createTurnLifecycle({ clock: () => Date.now() });
  const language = navigator.language.toLowerCase().startsWith('zh') ? 'zh-TW' : 'en';
  const dock = createDock(document, { language });
  dockHealth = () => dock.diagnostic();
  diagnostics = { stage: 'ready' };
  const zh = language === 'zh-TW';
  const words = {
    prepare: zh ? '附加回報設定' : 'Attach reporting setup',
    waiting: zh ? '首次回報設定可與你的問題一起送出，不必另開一則訊息。' : 'Send the reporting setup together with your first request.',
    autoAttach: zh ? '直接輸入工作需求，設定會自動附加，不需另送。' : 'Type your request; setup attaches automatically. No separate message.',
    drafted: zh ? '回報設定已附加，照常送出你的需求。' : 'Setup attached. Send your request normally.',
    prepared: zh ? '回報設定已送出；若無回報，請確認 Task Progress Live 工具可用。' : 'Setup sent. If no report arrives, check Task Progress Live tool availability.',
  };
  let thread, binding, mode, localPrepared, composing = false, savedRetired = '';
  let draftContext = null, latestPrep = null, pendingSend = null, attemptedRevision = null;
  let insertingDraft = false, inputQueued = false, settingsEpoch = 0;
  // Do not reuse cached preparation after the user's consent/settings change.
  chrome.storage.onChanged?.addListener((changes, area) => {
    if (area === 'local' && (changes['ctp:global:v1'] || (thread && changes['ctp:thread:' + thread]))) {
      settingsEpoch++;
      latestPrep = null;
    }
  });
  let nativeEnabled = false, claimInFlight = false;
  let nativeTrace = { stage:'no-offer', offers:0, http:null };
  function traceNative(stage, http = null) {
    nativeTrace = { ...nativeTrace, stage, http };
    diagnostics.nativeTrace = nativeTrace;
  }
  // Record only finite diagnostic codes. Do not log a ticket or page content.
  // Preserve the same fail-closed iframe and conversation checks.
  window.addEventListener('message', async event => {
    if (event.data?.type !== 'ctp-native-claim-v1' || claimInFlight) return;
    if (thread !== contextAt()) return;
    nativeTrace = { ...nativeTrace, offers:Math.min(10000,nativeTrace.offers+1) };
    if (!nativeEnabled) { traceNative('native-not-ready'); return; }
    if (!thread || isDraftContext(thread) || threadFromUrl(location.href) !== thread) {
      traceNative('route-not-ready'); return;
    }
    const ticket = nativeClaimGuard.claim(event, window, document, thread, reason => traceNative(reason));
    if (!ticket) return;
    const current = thread, source = event.source;
    const stillCurrent = () => threadFromUrl(location.href) === current && thread === current;
    claimInFlight = true;
    traceNative('claim-pending');
    try {
      const result = await chrome.runtime.sendMessage({ type:'native-claim', thread:current, ticket });
      if (!stillCurrent()) return;
      if (result?.ok) {
        diagnostics.nativeClaim = 'accepted';
        traceNative('accepted', result.http ?? null);
        try { source.postMessage({type:'ctp-native-ack-v1'}, '*'); }
        catch { traceNative('ack-send-failed', result.http ?? null); }
      } else {
        diagnostics.nativeClaim = result?.http ? 'HTTP ' + result.http : 'not-confirmed';
        traceNative('claim-rejected', result?.http ?? null);
      }
    } catch {
      if (stillCurrent()) { diagnostics.nativeClaim = 'unavailable'; traceNative('claim-unavailable'); }
    } finally { claimInFlight = false; }
  });
  function contextAt() {
    if (isNewChatUrl(location.href) && !draftContext) draftContext = 'draft:' + crypto.randomUUID();
    return contextFromUrl(location.href, draftContext);
  }
  function echoed(revision) {
    const newest = [...document.querySelectorAll('[data-message-author-role="user"]')].at(-1);
    return Boolean(newest && instructionEcho(newest.textContent, revision));
  }
  const retiredKey = id => 'ctp:retired-turns:' + id;
  function rememberRetired() {
    const ids = turn.retiredIds(), signature = ids.join(',');
    if (!thread || isDraftContext(thread) || signature === savedRetired) return;
    savedRetired = signature;
    // Only opaque report IDs; never persist prompt text, task names or credentials.
    void chrome.storage.local.set({ [retiredKey(thread)]: ids }).catch(() => {});
  }
  document.addEventListener('compositionstart', () => { composing = true; }, true);
  document.addEventListener('compositionend', () => { composing = false; }, true);
  const reset = next => {
    dock.dispose(); thread = next; turn.reset(); nativeEnabled = false;
    nativeTrace = { stage:'no-offer', offers:0, http:null };
    binding = mode = localPrepared = null; savedRetired = '';
    latestPrep = pendingSend = attemptedRevision = null;
    if (!isDraftContext(next)) draftContext = null;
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
    if (!event.isTrusted || !mode || !thread || contextAt() !== thread || busyNow()) return;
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
      const actual = editor.value ?? editor.innerText ?? editor.textContent ?? '';
      if (latestPrep && instructionEcho(actual, latestPrep.revision)) {
        pendingSend = { context: thread, revision: latestPrep.revision, expires: Date.now() + 12000 };
      } else {
        pendingSend = null;
        attemptedRevision = null;
      }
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
      if (mode && thread && contextAt() === thread && turn.observeBusy(busyNow())) {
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
    const appendable = Boolean(editor && (editor.isContentEditable || editor.tagName === 'TEXTAREA') &&
      !editor.querySelector('img, video, [contenteditable="false"]') && !composing);
    return { editor, focused, empty: blank, appendable, text, busy: busyNow() };
  }

  // Prepare a visible draft only. A nonempty draft can be appended to only with
  // explicit global consent or a deliberate click on the attach button.
  // Keep existing text and selection; never submit or synthesize a send event.
  function prepareDraft(current, prep, explicit = false) {
    if (contextAt() !== current || binding !== prep.revision) return false;
    let state = composerState();
    if (!state.appendable || (!state.empty && !prep.attach && !explicit) ||
        (state.empty && prep.attach && !explicit) || state.busy ||
        turn.pending() || document.visibilityState !== 'visible' || !document.hasFocus() ||
        (!explicit && !state.focused)) return false;
    if (instructionEcho(state.text, prep.revision)) { attemptedRevision = prep.revision; return true; }
    if (!state.empty && !explicit && !(state.editor === document.activeElement ||
        state.editor.contains(document.activeElement))) return false;
    state.editor.focus({ preventScroll: true });
    state = composerState();
    if (!state.appendable || state.busy || !state.focused || contextAt() !== current) return false;
    const editor = state.editor, oldText = state.text;
    if ((!state.empty && !prep.attach && !explicit) || (state.empty && prep.attach && !explicit)) return false;
    if (instructionEcho(oldText, prep.revision)) return true;
    const textarea = editor.tagName === 'TEXTAREA';
    const selection = window.getSelection();
    let oldRange = null, oldStart = null, oldEnd = null, oldDirection = null;
    insertingDraft = true;
    try {
      if (!state.empty) {
        if (textarea) {
          oldStart = editor.selectionStart; oldEnd = editor.selectionEnd; oldDirection = editor.selectionDirection;
          editor.setSelectionRange(editor.value.length, editor.value.length);
        } else {
          if (selection?.rangeCount && editor.contains(selection.anchorNode)) oldRange = selection.getRangeAt(0).cloneRange();
          const range = document.createRange();
          range.selectNodeContents(editor); range.collapse(false);
          selection.removeAllRanges(); selection.addRange(range);
        }
      }
      document.execCommand('insertText', false, (state.empty ? '' : '\n\n') + prep.instruction + '\n\n');
    } catch { return false; }
    finally {
      insertingDraft = false;
      try {
        if (!state.empty && textarea && oldStart !== null) editor.setSelectionRange(oldStart, oldEnd, oldDirection);
        if (!state.empty && oldRange && selection) { selection.removeAllRanges(); selection.addRange(oldRange); }
      } catch {}
    }
    const actual = editor.value ?? editor.innerText ?? editor.textContent ?? '';
    // Insertion alone is not proof of a sent instruction; no persistent marker here.
    const attached = instructionEcho(actual, prep.revision);
    if (attached) attemptedRevision = prep.revision;
    return attached && (state.empty || normalize(actual).startsWith(normalize(oldText)));
  }

  function tryAutoAttach() {
    const prep = latestPrep;
    if (!thread || !prep?.eligible || !prep.attach || !prep.automatic ||
        localPrepared === prep.revision || prep.prepared === prep.revision ||
        attemptedRevision === prep.revision || pendingSend || insertingDraft) return false;
    if (composerState().empty) return false;
    return prepareDraft(thread, prep);
  }

  // The cached pairing is ready locally; typing, paste and IME completion
  // trigger attachment independently of the relay polling interval.
  function scheduleAutoAttach(event) {
    if (!event.isTrusted || composing || insertingDraft || inputQueued || !latestPrep?.attach) return;
    const editor = findComposerEditor(document);
    if (!editor || !editor.contains(event.target)) return;
    inputQueued = true;
    queueMicrotask(() => {
      inputQueued = false;
      if (!composing) tryAutoAttach();
    });
  }
  document.addEventListener('input', scheduleAutoAttach, true);
  document.addEventListener('compositionend', scheduleAutoAttach, true);

  async function poll() {
    const current = contextAt();
    try {
      if (document.visibilityState === 'hidden') return;
      nativeClaimGuard.observeRoute(window, threadFromUrl(location.href));
      if (current !== thread) {
        // A first message can change / into /c/<id>. Retain the provisional
        // channel only when our exact marker is echoed in that sent message.
        const candidate = isDraftContext(thread) && current && !isDraftContext(current) &&
          pendingSend?.context === thread && Date.now() <= pendingSend.expires;
        if (candidate) {
          if (!echoed(pendingSend.revision)) {
            turn.observeBusy(busyNow());
            dock.update(turn.snapshot(mode));
            return;
          }
          const claimed = await chrome.runtime.sendMessage({ type: 'claim-draft', thread: current,
            draft: thread, revision: pendingSend.revision });
          // Leave the pending send intact across SPA navigation; the next poll claims or resets it.
      if (contextAt() !== current) return;
          if (claimed?.ok) {
            thread = current; draftContext = null;
            localPrepared = pendingSend.revision; pendingSend = latestPrep = attemptedRevision = null;
            savedRetired = '';
          } else reset(current);
        } else reset(current);
      }
      if (!current) { diagnostics = { stage: 'unsupported-route' }; dock.update({...empty('unpaired'),pairingReason:'unsupported-route'}); return; }
      if (pendingSend?.context === current && !isDraftContext(current)) {
        if (Date.now() > pendingSend.expires) pendingSend = null;
        else if (echoed(pendingSend.revision)) {
          const sent = await chrome.runtime.sendMessage({ type: 'draft-prepared', thread: current, revision: pendingSend.revision });
          // Leave the pending send intact across SPA navigation; the next poll claims or resets it.
      if (contextAt() !== current) return;
          if (sent?.ok) { localPrepared = pendingSend.revision; pendingSend = null; }
        }
      }
      // Local preflight creates the provisional channel before relay I/O.
      // This is not a report or proof that the ChatGPT tool is available.
      if (isDraftContext(current) && !binding) {
        const epoch = settingsEpoch;
        const initial = composerState();
        const early = await chrome.runtime.sendMessage({ type: 'prepare', thread: current,
          busy: initial.busy, focused: initial.focused, empty: initial.empty });
        if (contextAt() !== current || epoch !== settingsEpoch) return;
        if (early?.paired && early.preparation?.eligible && early.preparation.attach) {
          binding = early.binding; mode = early.mode; latestPrep = early.preparation;
          tryAutoAttach();
        }
      }
      const before = composerState();
      if (mode && turn.observeBusy(before.busy)) { rememberRetired(); dock.update(turn.snapshot(mode)); }
      const requestRevision = turn.revision(), requestEpoch = settingsEpoch;
      const response = await chrome.runtime.sendMessage({
        type: 'snapshot', thread: current, busy: before.busy, focused: before.focused, empty: before.empty, nativeTrace,
      });
      // Navigation may happen while the worker reads another thread.
      // Leave the pending send intact across SPA navigation; the next poll claims or resets it.
      if (contextAt() !== current) return;
      // A new send can race an in-flight read; discard that old read.
      if (requestRevision !== turn.revision() || requestEpoch !== settingsEpoch) return;
      nativeEnabled = response?.native === true;
      diagnostics = { stage: 'poll', nativeTrace, native: nativeEnabled, relayHttp: response?.relayHttp ?? null, nativeClaim: diagnostics.nativeClaim ?? null, provisional: isDraftContext(current), paired: response?.paired === true,
        pairingReason: response?.reason ?? (!response ? 'worker-no-response' : null),
        credentialRecovery: response?.credentialRecovery === 'verified' ? 'verified' : null,
        relayError: response?.error === true, mode: response?.mode ?? null,
        reportStatus: response?.snapshot?.status ?? null,
        tasks: response?.snapshot?.tasks?.length ?? 0,
        completed: response?.snapshot?.completed ?? null,
        percent: response?.snapshot?.percent ?? null };
      if (!response?.paired) {
        if (binding !== 'unpaired') { dock.dispose(); turn.reset(); binding = 'unpaired'; mode = localPrepared = null; latestPrep = pendingSend = attemptedRevision = null; }
        if (response?.disabled) dock.dispose();
        else dock.update({...empty(response?.error || !response ? 'unavailable' : 'unpaired'),pairingReason:diagnostics.pairingReason});
        return;
      }
      if (binding !== response.binding) {
        dock.dispose(); turn.reset(); localPrepared = mode = null; latestPrep = pendingSend = attemptedRevision = null;
        // Keep stale reports suppressed after a browser reload, even when the
        // intervening message did not generate a new MCP report.
        try {
          const key = retiredKey(current);
          const saved = isDraftContext(current) ? {} : await chrome.storage.local.get(key);
          // Leave the pending send intact across SPA navigation; the next poll claims or resets it.
      if (contextAt() !== current) return;
          turn.restoreRetired(saved[key]);
        } catch {}
        savedRetired = turn.retiredIds().join(',');
        binding = response.binding;
      }
      // Balanced and Detailed share a verified native binding; update cadence
      // without disposing the active task rows or resetting the local clock.
      mode = response.mode;
      const busy = busyNow(), view = response.error ? null : response.snapshot;
      const prep = response.preparation;
      latestPrep = prep ?? null;
      if (prep?.attach && (!response.error || isDraftContext(current))) tryAutoAttach();
      else if (prep?.auto && localPrepared !== prep.revision && attemptedRevision !== prep.revision &&
          !pendingSend && !response.error) prepareDraft(current, prep);
      const prepared = prep && (prep.prepared === prep.revision || localPrepared === prep.revision);
      const changed = prep && prep.prepared && prep.prepared !== prep.revision;
      const state = composerState();
      const drafted = prep && instructionEcho(state.text, prep.revision);
      const notice = prep && !busy && (!view || changed) && !response.error ? {
        text: prepared ? words.prepared : drafted ? words.drafted : prep.attach && prep.eligible ? words.autoAttach : words.waiting,
        label: words.prepare,
        disabled: Boolean(prepared || drafted || !state.appendable || (prep.attach && state.empty)),
        action: () => prepareDraft(current, prep, true),
      } : null;

      turn.receive(view, { busy, error: response.error === true });
      rememberRetired();
      const panel = turn.snapshot(mode);
      diagnostics.attachmentReady = Boolean(prep?.eligible && prep.attach);
      diagnostics.setupAttached = Boolean(drafted);
      diagnostics.setupSent = Boolean(prepared);
      diagnostics.panelStatus = panel.status;
      diagnostics.panelTasks = panel.tasks.length;
      diagnostics.panelPercent = panel.percent;
      dock.update(response?.reason ? {...panel,pairingReason:response.reason} : panel, notice);
    } catch (error) {
      diagnostics = { ...diagnostics, stage: 'poll-error', errorType: error?.name ?? 'Error', pairingReason:'worker-no-response' };
      if (contextAt() === current) {
        turn.receive(null, { busy: busyNow(), error: true });
        rememberRetired();
        dock.update({...turn.snapshot(mode),pairingReason:'worker-no-response'});
      }
    } finally { setTimeout(poll, 1000); }
  }
  void poll();
  })().catch(error => { diagnostics = { stage: 'initialization-error', errorType: error?.name ?? 'Error' }; });
})();
