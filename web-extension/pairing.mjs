import { serverOrigin, channelPattern } from './thread.mjs';
import { normalizeMode, needsRelay } from './mode.mjs';
export const globalKey = 'ctp:global:v1';
export const preparedKey = thread => 'ctp:sent:v2:' + thread;
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const randomSeed = () => hex(crypto.getRandomValues(new Uint8Array(32)));

// A private browser-local seed is never shared with the page or relay.
// Changing the relay origin rotates the seed; changing cadence does not.
export function makeGlobalSettings(previous, input) {
  const mode = normalizeMode(input.mode);
  const origin = serverOrigin(input.origin || previous?.origin || 'http://127.0.0.1:8789');
  if (!origin) throw new Error('Invalid progress service origin');
  // Authorization is independent of reporting cadence, including dormant Eco.
  const nativeSession = input.nativeSession === true;
  const installKey = input.installKey || previous?.installKey;
  if (nativeSession && (new URL(origin).hostname !== '127.0.0.1' || !channelPattern.test(installKey ?? ''))) throw new Error('Native mode requires a local relay and installation key');
  const seed = previous?.origin === origin && channelPattern.test(previous.seed ?? '') ? previous.seed : randomSeed();
  return { enabled: input.enabled === true, mode, origin, seed, prepareDraft: input.prepareDraft === true, attachDraft: input.attachDraft === true, ...(nativeSession ? { nativeSession: true, installKey } : {}) };
}

// Reconnect through the existing native host without changing Detailed to Balanced.
export function makeNativeConnectionSettings(previous, preferredMode, origin, installKey) {
  const mode = normalizeMode(preferredMode) === 'detailed' ? 'detailed' : 'balanced';
  return makeGlobalSettings(previous, {enabled:true, mode, origin, prepareDraft:false,
    attachDraft:false, nativeSession:true, installKey});
}

// Bounded diagnostic codes for the exact pairing gate, not an inference from UI.
export function pairingFailure(config,saved,thread) {
  if(!thread)return 'unsupported-route';
  if(saved?.disabled)return 'thread-disabled';
  if(!saved&&!config)return 'global-not-saved';
  if(!saved&&config.enabled!==true)return 'global-disabled';
  const source=saved??config;
  if(!needsRelay(source.mode))return null;
  const origin=serverOrigin(source.origin);
  if(!origin||origin!==source.origin)return saved?'thread-invalid-binding':'invalid-origin';
  if(saved)return channelPattern.test(source.channel??'')?null:'thread-invalid-binding';
  if(!channelPattern.test(source.seed??''))return 'invalid-seed';
  if(source.nativeSession===true) {
    if(new URL(origin).hostname!=='127.0.0.1')return 'invalid-origin';
    if(!channelPattern.test(source.installKey??''))return 'native-credential-missing';
  }
  return null;
}

// Existing explicit pairings and opt-outs take precedence over the default.
export async function resolvePair(config, saved, thread) {
  if (pairingFailure(config,saved,thread)) return null;
  const automatic = !saved;
  const source = saved ?? config;
  if (!source || (automatic && source.enabled !== true)) return null;
  const mode = normalizeMode(source.mode);
  if (!needsRelay(mode)) return { mode, automatic, prepareDraft: false };
  const origin = serverOrigin(source.origin);
  if (!origin || origin !== source.origin) return null;
  const native = automatic && source.nativeSession === true;
  if (native && (new URL(origin).hostname !== '127.0.0.1' || !channelPattern.test(source.installKey ?? ''))) return null;
  let channel = source.channel;
  if (automatic) {
    if (!channelPattern.test(source.seed ?? '')) return null;
    const bytes = Uint8Array.from(source.seed.match(/../g), x => parseInt(x, 16));
    const key = await crypto.subtle.importKey('raw', bytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    channel = hex(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode((native ? 'ctp:native:v1:' : 'ctp:thread:v1:') + thread))));
  }
  if (!channelPattern.test(channel ?? '')) return null;
  if (native) return { mode, origin, channel, automatic, native: true, installKey: source.installKey, prepareDraft: false };
  return { mode, origin, channel, automatic, prepareDraft: automatic && source.prepareDraft === true, ...(automatic && source.attachDraft === true ? { attachDraft: true } : {}) };
}

export function preparationRevision(pair) {
  return pair?.channel ? pair.mode + ':' + pair.channel : null;
}

// Prepared means an observed sent instruction or a real report, not merely a visible draft.
// A changed reporting cadence needs a new instruction even if a prior report remains.
export function canPrepareDraft({ pair, prepared, hasReport }) {
  const revision = preparationRevision(pair);
  return Boolean(revision && pair.automatic && pair.prepareDraft && prepared !== revision &&
    (!hasReport || Boolean(prepared)));
}

export function shouldPrepareDraft({ pair, prepared, hasReport, busy, focused, empty }) {
  // Opted-in attachment waits for an actual request; preserve legacy blank-only consent.
  return canPrepareDraft({ pair, prepared, hasReport }) && !busy && focused &&
    (pair.attachDraft === true ? !empty : empty);
}
