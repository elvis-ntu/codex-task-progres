import test from 'node:test';
import assert from 'node:assert/strict';
import { contextFromUrl, isNewChatUrl, instructionEcho, canAdoptDraft } from './session-flow.mjs';
import { makeGlobalSettings, resolvePair, preparationRevision, shouldPrepareDraft } from './pairing.mjs';
const home = 'https://chatgpt.com/';
const draft = 'draft:12345678-1234-1234-1234-123456789abc';
const second = 'draft:12345678-1234-1234-1234-123456789abd';
const thread = '22345678-1234-1234-1234-123456789abc';
const config = makeGlobalSettings(null, { enabled: true, mode: 'balanced', prepareDraft: true });
test('new regular chat gets a channel before its URL has an ID, with tab isolation', async () => {
  const first = await resolvePair(config, null, contextFromUrl(home, draft));
  const next = await resolvePair(config, null, contextFromUrl(home, second));
  assert.ok(first.channel);
  assert.notEqual(first.channel, next.channel);
  assert.equal(contextFromUrl(home + 'c/' + thread, draft), thread);
  assert.equal(contextFromUrl(home + '?temporary-chat=true', draft), null);
  assert.equal(isNewChatUrl('https://example.com/'), false);
});
test('new chat adoption requires the exact pending binding and cannot overwrite explicit settings', async () => {
  const revision = preparationRevision(await resolvePair(config, null, draft));
  const state = { pending: { draft, revision, at: 100 }, draft, revision, now: 200 };
  assert.ok(canAdoptDraft(state));
  assert.ok(instructionEcho('Actual user message ' + revision.split(':')[1], revision));
  assert.equal(instructionEcho('Unrelated user message', revision), false);
  for (const patch of [{draft:second},{revision:'bad'},{saved:{disabled:true}},{alias:draft},{now:601000}]) {
    assert.equal(canAdoptDraft({...state,...patch}), false);
  }
  const before = await resolvePair(config, null, draft);
  const after = await resolvePair(config, null, draft);
  assert.equal(before.channel, after.channel);
});
test('nonempty draft preparation is separately opt-in; Eco remains relay-free', async () => {
  const pair = await resolvePair(config,null,draft);
  const state = { pair, prepared:null, hasReport:false, busy:false, focused:true, empty:false };
  assert.equal(shouldPrepareDraft(state),false);
  const attached = await resolvePair(makeGlobalSettings(config,{enabled:true,mode:'balanced',prepareDraft:true,attachDraft:true}),null,draft);
  assert.equal(shouldPrepareDraft({...state,pair:attached}),true);
  assert.equal(shouldPrepareDraft({...state,pair:attached,busy:true}),false);
  assert.equal(shouldPrepareDraft({...state,pair:attached,prepared:preparationRevision(attached)}),false);
  const eco = await resolvePair(makeGlobalSettings(config,{enabled:true,mode:'eco'}),null,draft);
  assert.equal(eco.channel,undefined);
});
