import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGlobalSettings, resolvePair, preparationRevision, shouldPrepareDraft } from './pairing.mjs';
const origin = 'http://127.0.0.1:8789';
const a = '12345678-1234-1234-1234-123456789abc';
const b = '12345678-1234-1234-1234-123456789abd';
const legacy = { mode: 'detailed', origin, channel: 'a'.repeat(64) };
const configure = (previous, overrides = {}) => makeGlobalSettings(previous, { enabled: true, mode: 'balanced', origin, prepareDraft: true, ...overrides });
test('a saved global configuration survives reload and isolates conversations', async () => {
  const config = configure(null);
  const first = await resolvePair(config, null, a);
  const again = await resolvePair(JSON.parse(JSON.stringify(config)), null, a);
  const second = await resolvePair(config, null, b);
  assert.deepEqual(first, again);
  assert.match(first.channel, /^[0-9a-f]{64}$/);
  assert.notEqual(first.channel, second.channel);
  assert.notEqual(first.channel, config.seed);
  assert.equal(first.automatic, true);
  assert.equal(first.prepareDraft, true);
});
test('changes to cadence preserve channels; changes to service origin rotate them', async () => {
  const config = configure(null);
  const first = await resolvePair(config, null, a);
  const detailed = await resolvePair(configure(config, { mode: 'detailed' }), null, a);
  const moved = await resolvePair(configure(config, { origin: 'https://progress.example' }), null, a);
  assert.equal(first.channel, detailed.channel);
  assert.notEqual(preparationRevision(first), preparationRevision(detailed));
  assert.notEqual(first.channel, moved.channel);
  assert.equal(shouldPrepareDraft({ pair: detailed, prepared: preparationRevision(first), hasReport: true, busy: false, focused: true, empty: true }), true);
});
test('manual legacy pairing wins, and explicit per-thread opt-out stays disabled', async () => {
  const config = configure(null);
  assert.deepEqual(await resolvePair(config, legacy, a), { ...legacy, automatic: false, prepareDraft: false });
  assert.equal(await resolvePair(config, { disabled: true }, a), null);
  assert.equal(await resolvePair({ ...config, enabled: false }, null, a), null);
  assert.equal(await resolvePair(config, { ...legacy, channel: 'invalid' }, a), null);
});
test('Eco never yields a relay channel; invalid origins fail closed', async () => {
  const eco = configure(null, { mode: 'eco', origin: '', prepareDraft: true });
  assert.deepEqual(await resolvePair(eco, null, a), { mode: 'eco', automatic: true, prepareDraft: false });
  assert.throws(() => configure(null, { origin: 'http://not-local.example' }));
  assert.equal(await resolvePair({ enabled: true, mode: 'balanced', origin, seed: 'bad' }, null, a), null);
});
test('auto-preparation only runs for a fresh automatic relay binding in an idle empty focused composer', async () => {
  const pair = await resolvePair(configure(null), null, a);
  const state = { pair, prepared: null, hasReport: false, busy: false, focused: true, empty: true };
  assert.equal(shouldPrepareDraft(state), true);
  for (const patch of [{ busy: true }, { focused: false }, { empty: false }, { hasReport: true }, { prepared: preparationRevision(pair) }, { pair: { ...pair, prepareDraft: false } }]) {
    assert.equal(shouldPrepareDraft({ ...state, ...patch }), false);
  }
});
