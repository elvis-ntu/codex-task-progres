import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGlobalSettings, resolvePair, preparationRevision, shouldPrepareDraft } from './pairing.mjs';
const draft='draft:12345678-1234-1234-1234-123456789abc';
const config = makeGlobalSettings(null,{enabled:true,mode:'balanced',prepareDraft:true,attachDraft:true});
test('opted-in automatic setup waits for real text rather than preparing a setup-only message',async()=>{
  const pair=await resolvePair(config,null,draft);
  const state={pair,prepared:null,hasReport:false,busy:false,focused:true,empty:true};
  assert.equal(shouldPrepareDraft(state),false);
  assert.equal(shouldPrepareDraft({...state,empty:false}),true);
  assert.equal(shouldPrepareDraft({...state,empty:false,busy:true}),false);
  assert.equal(shouldPrepareDraft({...state,empty:false,prepared:preparationRevision(pair)}),false);
});
test('existing blank-only consent and explicit opt-outs are preserved',async()=>{
  const pair=await resolvePair({...config,attachDraft:false},null,draft);
  const state={pair,prepared:null,hasReport:false,busy:false,focused:true,empty:true};
  assert.equal(shouldPrepareDraft(state),true);
  assert.equal(shouldPrepareDraft({...state,empty:false}),false);
  assert.equal(await resolvePair(config,{disabled:true},draft),null);
  const eco=await resolvePair({...config,mode:'eco'},null,draft);
  assert.equal(shouldPrepareDraft({...state,pair:eco}),false);
});

test('fresh opted-in draft is paired before relay poll, and cannot be claimed in another tab', async()=>{
  const { globalKey, preparedKey }=await import('./pairing.mjs');
  const { pendingKey, aliasKey }=await import('./session-flow.mjs');
  const local={ [globalKey]:config }, session={};
  const storage=data=>({get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>k in data).map(k=>[k,data[k]])),set:async next=>Object.assign(data,next),remove:async key=>{delete data[key];}});
  const originalChrome=globalThis.chrome,originalFetch=globalThis.fetch;
  let listener, fetches=0;
  globalThis.chrome={runtime:{id:'extension-id',onMessage:{addListener:fn=>{listener=fn;}}},storage:{local:storage(local),session:storage(session)}};
  globalThis.fetch=async()=>{fetches++;throw new Error('relay unavailable');};
  const home='https://chatgpt.com/',other='draft:12345678-1234-1234-1234-123456789abd',thread='22345678-1234-1234-1234-123456789abc';
  const send=(context,url=home,tab=1,extra={})=>new Promise(resolve=>{
    const sender={id:'extension-id',frameId:0,tab:{id:tab,url},url};
    if(!listener({type:'prepare',thread:context,busy:false,focused:true,empty:true,...extra},sender,resolve))resolve(null);
  });
  try{
    await import('./background.mjs?p0-preflight');
    const first=await send(draft);
    assert.ok(first?.paired&&first.preparation.eligible&&first.preparation.attach);
    assert.equal(first.preparation.auto,false);
    assert.equal(fetches,0);
    assert.equal(session[pendingKey(1)].revision,first.binding);
    assert.notEqual((await send(other,home,2)).binding,first.binding);
    assert.equal(await send(draft,home+'?temporary-chat=true'),null);
    assert.equal((await send(thread,home+'c/'+thread)).paired,false);
    assert.equal((await send(thread,home+'c/'+thread,2,{type:'claim-draft',draft,revision:first.binding})).ok,false);
    assert.equal((await send(thread,home+'c/'+thread,1,{type:'claim-draft',draft,revision:first.binding})).ok,true);
    assert.equal(local[aliasKey(thread)],draft);
    assert.equal(local[preparedKey(thread)],first.binding);
    local[globalKey]={...config,attachDraft:false};
    assert.equal((await send(other,home,3)).paired,false);
    local[globalKey]={...config,mode:'eco'};
    assert.equal((await send(other,home,3)).paired,false);
    assert.equal(fetches,0);
  }finally{globalThis.fetch=originalFetch;if(originalChrome===undefined)delete globalThis.chrome;else globalThis.chrome=originalChrome;}
});
