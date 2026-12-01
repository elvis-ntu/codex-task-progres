// Only existing regular conversation URLs are supported. The ID stays in browser storage.
export function threadFromUrl(value) {
  try {
    const url = new URL(value);
    if (url.origin !== 'https://chatgpt.com') return null;
    const match = /^\/(?:g\/[^/]+\/)?c\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/?$/i.exec(url.pathname);
    return match?.[1].toLowerCase() ?? null;
  } catch { return null; }
}
export function serverOrigin(value) {
  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/') return null;
    if (url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === '127.0.0.1')) return url.origin;
  } catch {}
  return null;
}
export const storageKey = thread => 'ctp:thread:' + thread;
export const channelPattern = /^[0-9a-f]{64}$/;
