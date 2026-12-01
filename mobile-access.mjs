import { createHash } from 'node:crypto';

export const capabilityPattern = /^[0-9a-f]{64}$/;
const viewDomain = 'task-progress-view-v1:';

// A viewer can receive this derived capability without receiving the reporting key.
// Domain separation keeps the read capability distinct from the store's channel hash.
export function createViewToken(channel) {
  if (typeof channel !== 'string' || !capabilityPattern.test(channel)) throw new Error('Invalid channel');
  return createHash('sha256').update(viewDomain + channel).digest('hex');
}

export function publicOrigin(value) {
  if (value === undefined || value === null || value === '') return null;
  try {
    const url = new URL(value);
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) ||
        url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error();
    return url.origin;
  } catch {
    // Do not repeat an invalid input: it could contain a credential or private URL.
    throw new Error('PUBLIC_ORIGIN must be an HTTPS origin (or loopback HTTP for development).');
  }
}
