// New chats need an isolated local route before ChatGPT assigns a conversation ID.
import { threadFromUrl, channelPattern } from './thread.mjs';
const draftPattern = /^draft:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isDraftContext = value => typeof value === 'string' && draftPattern.test(value);
export function isNewChatUrl(value) {
  try {
    const url = new URL(value);
    // Fail closed on temporary chats and unsupported surfaces.
    return url.origin === 'https://chatgpt.com' && url.pathname === '/' &&
      [...url.searchParams.keys()].every(key => key === 'model');
  } catch { return false; }
}
export function contextFromUrl(url, draft) {
  return threadFromUrl(url) ?? (isNewChatUrl(url) && isDraftContext(draft) ? draft : null);
}
export const aliasKey = thread => 'ctp:alias:v1:' + thread;
export const pendingKey = tab => 'ctp:pending:v1:' + tab;
export function instructionEcho(text, revision) {
  const channel = typeof revision === 'string' ? revision.split(':').at(-1) : '';
  // Only match our exact marker; never return or persist any user message text.
  return channelPattern.test(channel) && typeof text === 'string' && text.includes(channel);
}
export function canAdoptDraft({ pending, draft, revision, saved, alias, now = Date.now() }) {
  return Boolean(!saved && !alias && isDraftContext(draft) && pending?.draft === draft &&
    pending.revision === revision && now >= pending.at && now - pending.at <= 10 * 60 * 1000);
}
