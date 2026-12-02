import test from 'node:test';
import assert from 'node:assert/strict';
import {makeGlobalSettings,resolvePair} from './pairing.mjs';
import {nativeSnapshot} from './native-client.mjs';
const key='a'.repeat(64),thread='12345678-1234-1234-1234-123456789abc',origin='http://127.0.0.1:8789';
const legacy=makeGlobalSettings(null,{enabled:true,mode:'balanced',origin,prepareDraft:true,attachDraft:true});
const native=makeGlobalSettings(legacy,{enabled:true,mode:'balanced',origin,nativeSession:true,installKey:key});
test('native mode is explicitly opted in, local only, never prepares a prompt and derives a distinct reader',async()=>{
  const a=await resolvePair(native,null,thread),b=await resolvePair(legacy,null,thread);
  assert.equal(a.native,true);assert.equal(a.prepareDraft,false);assert.notEqual(a.channel,b.channel);
  assert.equal(await resolvePair(native,{disabled:true},thread),null);
  assert.throws(()=>makeGlobalSettings(legacy,{enabled:true,mode:'balanced',origin:'https://example.com',nativeSession:true,installKey:key}));
  assert.throws(()=>makeGlobalSettings(legacy,{enabled:true,mode:'balanced',origin,nativeSession:true,installKey:'bad'}));
});
test('first-turn provisional snapshot performs no network call; real conversation can claim and read',async()=>{
  const pair=await resolvePair(native,null,thread);let calls=0;
  const view={turnId:'turn-123',status:'running',tasks:[],elapsed:1};
  const fetcher=async(url,options)=>{calls++;assert.equal(options.headers['X-Task-Progress-Install-Key'],key);
    assert.equal(options.headers.Authorization,'Bearer '+pair.channel);
    return {ok:true,status:200,json:async()=>url.endsWith('/native-claim')?{ok:true}:view};};
  const early=await nativeSnapshot(pair,{type:'snapshot'},true,fetcher);
  assert.equal(calls,0);assert.equal(early.snapshot,null);assert.equal(early.preparation,undefined);
  assert.equal((await nativeSnapshot(pair,{type:'native-claim',ticket:'b'.repeat(64)},true,fetcher)).ok,false);
  assert.equal(calls,0);assert.equal((await nativeSnapshot(pair,{type:'native-claim',ticket:'b'.repeat(64)},false,fetcher)).ok,true);
  const active=await nativeSnapshot(pair,{type:'snapshot'},false,fetcher);assert.deepEqual(active.snapshot,view);
  assert.ok(!JSON.stringify(active).includes(key));
});
test('HTTP failure differs from no report; no prompt or fake progress is generated',async()=>{
  const pair=await resolvePair(native,null,thread);
  const missing=await nativeSnapshot(pair,{type:'snapshot'},false,async()=>({ok:false,status:404}));
  assert.equal(missing.relayHttp,404);assert.equal(missing.error,true);assert.equal(missing.preparation,undefined);
  const empty=await nativeSnapshot(pair,{type:'snapshot'},false,async()=>({ok:true,status:200,json:async()=>null}));
  assert.equal(empty.snapshot,null);assert.equal(empty.error,undefined);
});
