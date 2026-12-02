import { threadFromUrl, storageKey } from './thread.mjs';
import { needsRelay, reportingInstruction } from './mode.mjs';
import { globalKey, preparedKey, resolvePair, preparationRevision, shouldPrepareDraft } from './pairing.mjs';

// Only this extension's top-frame content script can request its own conversation.
// The page never chooses a service URL, seed or arbitrary channel.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const thread = threadFromUrl(sender.url ?? sender.tab?.url);
  if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || !thread || message?.thread !== thread ||
      !['snapshot', 'draft-prepared'].includes(message.type)) return false;
  (async () => {
    const key = storageKey(thread), marker = preparedKey(thread);
    const saved = await chrome.storage.local.get([globalKey, key, marker]);
    const pair = await resolvePair(saved[globalKey], saved[key], thread);
    if (!pair) return { paired: false, disabled: saved[key]?.disabled === true };
    const { mode } = pair;
    if (!needsRelay(mode)) return { paired: true, mode, binding: 'eco', snapshot: null };
    const revision = preparationRevision(pair);
    if (message.type === 'draft-prepared') {
      if (message.revision !== revision) return { ok: false };
      await chrome.storage.local.set({ [marker]: revision });
      return { ok: true };
    }
    const result = {
      paired: true, mode, binding: revision,
      preparation: {
        instruction: reportingInstruction(mode, pair.channel),
        revision, auto: false, automatic: pair.automatic,
        prepared: saved[marker] ?? null,
      },
    };
    try {
      const response = await fetch(pair.origin + '/progress-state', {
        headers: { Authorization: 'Bearer ' + pair.channel },
        credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(2500),
      });
      if (!response.ok) throw new Error('HTTP error');
      const view = await response.json();
      if (view !== null && (typeof view.turnId !== 'string' || !Array.isArray(view.tasks) || view.tasks.length > 50 ||
          !['running', 'ended', 'interrupted'].includes(view.status) || !Number.isFinite(view.elapsed))) throw new Error('Invalid snapshot');
      // A real report also prevents unnecessary draft preparation after a relay restart.
      // Do not overwrite a marker for a previous cadence: that change still needs a new instruction.
      if (view && pair.automatic && !saved[marker]) {
        await chrome.storage.local.set({ [marker]: revision });
        result.preparation.prepared = revision;
      }
      result.preparation.auto = shouldPrepareDraft({
        pair, prepared: result.preparation.prepared, hasReport: Boolean(view),
        busy: message.busy !== false, focused: message.focused === true, empty: message.empty === true,
      });
      return { ...result, snapshot: view };
    } catch { return { ...result, error: true }; }
  })().then(respond, () => respond({ paired: false, error: true }));
  return true;
});
