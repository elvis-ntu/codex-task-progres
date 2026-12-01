import { threadFromUrl, storageKey, serverOrigin, channelPattern } from './thread.mjs';
import { normalizeMode, needsRelay } from './mode.mjs';

// Requests originate only from this extension's top-frame content script. Never accept a URL or capability from the page.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const thread = threadFromUrl(sender.tab?.url);
  if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || message?.type !== 'snapshot' || !thread || message.thread !== thread) {
    return false;
  }
  (async () => {
    const key = storageKey(thread);
    const pair = (await chrome.storage.local.get(key))[key];
    if (!pair) return { paired: false };
    const mode = normalizeMode(pair.mode);
    // Eco polls only the browser-local configuration, never the remote progress service.
    if (!needsRelay(mode)) return { paired: true, mode, snapshot: null };
    if (!channelPattern.test(pair.channel ?? '') || serverOrigin(pair.origin) !== pair.origin) return { paired: false };
    try {
      const response = await fetch(pair.origin + '/progress-state', {
        headers: { Authorization: 'Bearer ' + pair.channel },
        credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(2500),
      });
      if (!response.ok) throw new Error('HTTP error');
      const view = await response.json();
      if (view !== null && (typeof view.turnId !== 'string' || !Array.isArray(view.tasks) || view.tasks.length > 50 ||
          !['running', 'ended', 'interrupted'].includes(view.status) || !Number.isFinite(view.elapsed))) throw new Error('Invalid snapshot');
      return { paired: true, mode, snapshot: view };
    } catch { return { paired: true, mode, error: true }; }
  })().then(respond, () => respond({ paired: false }));
  return true;
});
