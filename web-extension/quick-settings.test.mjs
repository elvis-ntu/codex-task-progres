import test from 'node:test';
import assert from 'node:assert/strict';
import {globalKey,makeGlobalSettings,resolvePair} from './pairing.mjs';
const origin='http://127.0.0.1:8789', key='d'.repeat(64);
const route='12345678-1234-1234-1234-123456789abc';
let serial=0;
async function setup(t,{prior,granted=true,hostOK=true,storageOK=true,reorder=false}={}){
  const local=prior?{[globalKey]:structuredClone(prior)}:{}, session={};
  let listener,hostCalls=0,permissionCalls=0;
  const oldChrome=globalThis.chrome,oldFetch=globalThis.fetch;
  const area=(data,canWrite=()=>true)=>({
    get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>k in data).map(k=>[k,reorder&&data[k]&&typeof data[k]==='object'?Object.fromEntries(Object.keys(data[k]).sort().map(p=>[p,structuredClone(data[k][p])])):structuredClone(data[k])])),
    set:async values=>{if(!canWrite())throw Error('fixture storage failure');Object.assign(data,structuredClone(values));},
    remove:async k=>delete data[k],
  });
  globalThis.chrome={
    runtime:{id:'fixture-extension',getURL:path=>'chrome-extension://fixture-extension/'+path,
      onMessage:{addListener:fn=>listener=fn},sendNativeMessage:async(name,body)=>{
        hostCalls++;assert.equal(name,'com.taskprogress.live');assert.equal(body.type,'get-native-install-key');
        return hostOK?{ok:true,installKey:key}:{ok:false};
      }},
    permissions:{contains:async()=>granted,request:()=>{permissionCalls++;assert.fail('worker must never prompt for permission');}},
    storage:{local:area(local,()=>storageOK),session:area(session)},
  };
  globalThis.fetch=async(url,opts)=>{
    assert.ok(url.startsWith(origin));
    if(url.endsWith('/health'))return {ok:true,json:async()=>({nativeSession:true})};
    assert.equal(opts.headers['X-Task-Progress-Install-Key'],key);return {ok:true,json:async()=>null};
  };
  t.after(()=>{if(oldChrome===undefined)delete globalThis.chrome;else globalThis.chrome=oldChrome;globalThis.fetch=oldFetch;});
  await import('./background.mjs?quick-settings-'+(++serial));
  const sender={id:'fixture-extension',url:'chrome-extension://fixture-extension/popup.html'};
  const send=(message,from=sender)=>new Promise(resolve=>{
    if(!listener(message,from,resolve))resolve(null);
  });
  return {send,local,session,get hostCalls(){return hostCalls},get permissionCalls(){return permissionCalls},
    grant:()=>{granted=true},deny:()=>{granted=false}};
}
const select=(mode,transport)=>({type:'global-select',mode,...(transport?{transport}:{})});
const previous=(enabled=false)=>makeGlobalSettings(null,{enabled,mode:'balanced',origin,nativeSession:false,prepareDraft:true,attachDraft:true});
const verified=()=>makeGlobalSettings(null,{enabled:true,mode:'balanced',origin,nativeSession:true,installKey:key});
test('one selection recovers the exact disabled legacy configuration observed by the user',async t=>{
  const prior=previous(), f=await setup(t,{prior});
  const reply=await f.send(select('balanced'));
  assert.equal(reply?.ok,true,'choosing Balanced must commit without an extra Save');
  assert.equal(f.local[globalKey].enabled,true);assert.equal(f.local[globalKey].nativeSession,true);
  assert.equal(f.local[globalKey].seed,prior.seed);assert.equal(f.hostCalls,1);
  assert.equal(f.local[globalKey].prepareDraft,false);assert.equal(f.local[globalKey].attachDraft,false);
  assert.ok(!JSON.stringify(reply).includes(key));
});
test('mode switches, Off, and Eco preserve the verified reader without host calls or new permissions',async t=>{
  const prior=verified(), f=await setup(t,{prior});
  const reader=(await resolvePair(prior,null,route)).channel;
  for(const mode of ['detailed','eco','off','balanced']){
    const result=await f.send(select(mode));
    assert.equal(result?.ok,true);
    assert.equal(f.local[globalKey].enabled,mode!=='off');
    assert.equal(f.local[globalKey].seed,prior.seed);
    assert.equal(f.local[globalKey].installKey,key);
  }
  assert.equal((await resolvePair(f.local[globalKey],null,route)).channel,reader);
  assert.equal(f.hostCalls,0);assert.equal(f.permissionCalls,0);
});
test('new install stays disabled until required permission is explicitly granted in stable settings page',async t=>{
  const f=await setup(t,{granted:false});
  const reply=await f.send(select('detailed'));
  assert.equal(reply?.reason,'permission-required');assert.ok(reply.pending.id);
  assert.equal(f.local[globalKey],undefined);assert.equal(f.hostCalls,0);
  assert.deepEqual(reply.pending.permissions,{permissions:['nativeMessaging'],origins:['http://127.0.0.1/*']});
  assert.equal((await f.send({type:'global-resume',id:reply.pending.id})).reason,'permission-required');
  f.grant();
  assert.equal((await f.send({type:'global-resume',id:reply.pending.id})).ok,true);
  assert.equal(f.local[globalKey].mode,'detailed');assert.equal(f.local[globalKey].enabled,true);
  assert.equal((await f.send({type:'global-pending'})).pending,null);
});
test('dismissal or a newer explicit Off invalidates a pending permission action',async t=>{
  const f=await setup(t,{prior:previous(),granted:false});
  const r=await f.send(select('balanced'));
  assert.equal(r?.reason,'permission-required');
  await f.send(select('off'));f.grant();
  assert.equal((await f.send({type:'global-resume',id:r.pending.id})).ok,false);
  assert.equal(f.local[globalKey].enabled,false);assert.equal(f.hostCalls,0);
});
test('failed native host leaves saved flags and reader untouched, with a specific error',async t=>{
  const prior=previous(),f=await setup(t,{prior,hostOK:false});
  const reply=await f.send(select('balanced'));
  assert.equal(reply?.ok,false);assert.equal(reply.reason,'native-host-not-configured');
  assert.deepEqual(f.local[globalKey],prior);
});
test('storage failure never returns a successful saved state',async t=>{
  const prior=verified(),f=await setup(t,{prior,storageOK:false});
  assert.equal((await f.send(select('detailed')))?.ok,false);
  assert.deepEqual(f.local[globalKey],prior);
});
test('content scripts and other origins cannot change global consent',async t=>{
  const f=await setup(t,{prior:previous()});
  assert.equal(await f.send(select('balanced'),{id:'fixture-extension',frameId:0,url:'https://chatgpt.com/c/'+route}),null);
  assert.equal(await f.send(select('balanced'),{id:'different-extension',url:'chrome-extension://fixture-extension/popup.html'}),null);
  assert.equal(f.local[globalKey].enabled,false);assert.equal(f.hostCalls,0);
});
test('an existing enabled legacy connection is not silently migrated to native',async t=>{
  const prior=previous(true),f=await setup(t,{prior});
  assert.equal((await f.send(select('detailed')))?.ok,true);
  assert.equal(f.local[globalKey].nativeSession,undefined);assert.equal(f.local[globalKey].seed,prior.seed);
  assert.equal(f.hostCalls,0);
});

test('externally changed stored consent invalidates pending even if permissions were granted',async t=>{
  const f=await setup(t,{prior:previous(),granted:false});
  const r=await f.send(select('detailed'));
  assert.equal(r.reason,'permission-required');
  f.local[globalKey]={...f.local[globalKey],mode:'eco'};
  f.grant();
  assert.equal((await f.send({type:'global-resume',id:r.pending.id})).ok,false);
  assert.equal(f.local[globalKey].enabled,false);assert.equal(f.hostCalls,0);
});
test('cancel never changes stored settings; an old grant cannot resume the canceled intent',async t=>{
  const prior=previous(),f=await setup(t,{prior,granted:false});
  const r=await f.send(select('balanced'));
  assert.equal((await f.send({type:'global-cancel',id:r.pending.id})).ok,true);
  f.grant();
  assert.equal((await f.send({type:'global-resume',id:r.pending.id})).ok,false);
  assert.deepEqual(f.local[globalKey],prior);
});

test('Chrome storage can reorder fields without turning successful persistence into an error',async t=>{
  const prior=verified(),f=await setup(t,{prior,reorder:true});
  assert.equal((await f.send(select('detailed'))).ok,true);
  assert.equal(f.local[globalKey].mode,'detailed');
  assert.equal(f.local[globalKey].seed,prior.seed);
});

test('settings handoff opens only the extension-owned page, with no arbitrary URL',async()=>{
  const {openQuickSettingsTab}=await import('./quick-settings.mjs');
  const api={runtime:{getURL:path=>'chrome-extension://fixture-extension/'+path},
    tabs:{create:async options=>{assert.deepEqual(options,{url:'chrome-extension://fixture-extension/popup.html',active:true});return {id:7};}}};
  assert.equal(await openQuickSettingsTab(api),7);
  await assert.rejects(openQuickSettingsTab({...api,tabs:{create:async()=>({})}}),/settings-tab-unavailable/);
});
