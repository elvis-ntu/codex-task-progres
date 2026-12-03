import test from 'node:test';
import assert from 'node:assert/strict';
import {globalKey,makeGlobalSettings,resolvePair} from './pairing.mjs';
import {storageKey} from './thread.mjs';

const thread='12345678-1234-1234-1234-123456789abc';
const other='12345678-1234-1234-1234-123456789abd';
const origin='http://127.0.0.1:8789';
const installKey='d'.repeat(64), staleKey='e'.repeat(64);
const view={turnId:'fixture-turn-001',status:'running',elapsed:1,tasks:[{title:'Verified work',status:'in_progress',count:{done:1,total:3}}],percent:33};
let serial=0;
async function fixture(t,{mode='balanced',fault='missing',permission=true,override,hostReject=false,changeDuringRecovery=false}={}) {
  const originalChrome=globalThis.chrome,originalFetch=globalThis.fetch;
  const valid=makeGlobalSettings(null,{enabled:true,mode,origin,nativeSession:true,installKey,prepareDraft:true,attachDraft:true});
  const pair=await resolvePair(valid,null,thread);
  const config={...valid};
  if(fault==='missing')delete config.installKey;
  if(fault==='stale')config.installKey=staleKey;
  if(fault==='seed')delete config.seed;
  if(fault==='disabled')config.enabled=false;
  if(fault==='no-consent')delete config.nativeSession;
  const local={[globalKey]:config}, session={};
  if(override!==undefined)local[storageKey(thread)]=override;
  const original=structuredClone(local);
  const storage=data=>({
    get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>k in data).map(k=>[k,structuredClone(data[k])])),
    set:async values=>Object.assign(data,structuredClone(values)),
    remove:async key=>delete data[key],
  });
  let listener,hostCalls=0,requests=0;
  globalThis.chrome={
    runtime:{id:'fixture-extension',onMessage:{addListener:fn=>listener=fn},sendNativeMessage:async(name,request)=>{
      hostCalls++;assert.equal(name,'com.taskprogress.live');assert.deepEqual(request,{type:'get-native-install-key'});
      if(changeDuringRecovery)local[globalKey]={...config,enabled:false};
      if(hostReject)throw Error('fixture host unavailable');
      return {ok:true,installKey};
    }},
    permissions:{contains:async requested=>{assert.deepEqual(requested,{permissions:['nativeMessaging'],origins:['http://127.0.0.1/*']});return permission;},
      request:()=>assert.fail('must not request permission automatically')},
    storage:{local:storage(local),session:storage(session)},
  };
  const response=(status,body)=>({ok:status===200,status,json:async()=>body});
  globalThis.fetch=async(url,opts)=>{
    requests++;
    assert.ok(url.startsWith(origin+'/'));
    if(url.endsWith('/health'))return response(200,{ok:true,service:'task-progress-live',nativeSession:true});
    if(url.endsWith('/progress-state'))return response(200,null);
    assert.ok(url.endsWith('/native-progress-state')||url.endsWith('/native-claim'));
    if(opts.headers['X-Task-Progress-Install-Key']!==installKey)return response(401,{error:'auth'});
    const channel=opts.headers.Authorization.slice('Bearer '.length);
    if(url.endsWith('/native-claim'))return response(200,{ok:channel===pair?.channel&&JSON.parse(opts.body).ticket==='a'.repeat(64)});
    return response(200,channel===pair?.channel?view:null);
  };
  t.after(()=>{globalThis.fetch=originalFetch;if(originalChrome===undefined)delete globalThis.chrome;else globalThis.chrome=originalChrome});
  await import('./background.mjs?native-settings-recovery-'+(++serial));
  const send=(id=thread,tabUrl='https://chatgpt.com/c/'+thread,extra={})=>new Promise(resolve=>{
    const sender={id:'fixture-extension',frameId:0,url:'https://chatgpt.com/c/'+thread,tab:{id:1,url:tabUrl}};
    if(!listener({type:'snapshot',thread:id,busy:true,...extra},sender,resolve))resolve(null);
  });
  return {send,local,original,config,pair,get hostCalls(){return hostCalls},get requests(){return requests}};
}
for(const mode of ['balanced','detailed']){
  test('saved enabled Native '+mode+' with missing key restores existing reader without changing consent',async t=>{
    const f=await fixture(t,{mode});
    const result=await f.send();
    assert.equal(result?.paired,true,'enabled Native settings produced unpaired panel');
    assert.equal(result.native,true);
    assert.equal(result.mode,mode);
    assert.equal(result.binding,'native:'+f.pair.channel);
    assert.equal(result.snapshot?.percent,33);
    assert.equal(result.credentialRecovery,'verified');
    assert.equal(f.hostCalls,1);
    assert.equal((await f.send()).snapshot?.percent,33);
    assert.equal(f.hostCalls,1,'recovery must be bounded, not repeated each poll');
    assert.deepEqual(f.local,f.original,'automatic recovery must not overwrite user settings');
    assert.ok(!JSON.stringify(result).includes(installKey));
  });
}
test('stale installation credential is recovered after real reader HTTP 401',async t=>{
  const f=await fixture(t,{fault:'stale'});
  const result=await f.send();
  assert.equal(result?.snapshot?.percent,33);
  assert.equal(result.credentialRecovery,'verified');
  assert.equal(f.hostCalls,1);
  assert.deepEqual(f.local,f.original);
});
test('missing native host permission is never silently granted',async t=>{
  const f=await fixture(t,{permission:false});
  const result=await f.send();
  assert.equal(result?.paired,false);
  assert.equal(result?.reason,'native-credential-permission');
  assert.equal(f.hostCalls,0);assert.equal(f.requests,0);
});
test('native host failure has an explicit bounded diagnostic',async t=>{
  const f=await fixture(t,{hostReject:true});
  assert.equal((await f.send()).reason,'native-credential-unavailable');
  assert.equal((await f.send()).reason,'native-credential-unavailable');
  assert.equal(f.hostCalls,1);
});
test('missing seed cannot be recreated as if it were the original verified reader',async t=>{
  const f=await fixture(t,{fault:'seed'});
  assert.equal((await f.send()).reason,'invalid-seed');
  assert.equal(f.hostCalls,0);assert.equal(f.requests,0);
});
test('explicit per-chat opt-out remains disabled',async t=>{
  const f=await fixture(t,{override:{disabled:true}});
  const result=await f.send();assert.equal(result.disabled,true);assert.equal(result.reason,'thread-disabled');
  assert.equal(f.hostCalls,0);assert.equal(f.requests,0);
});
test('invalid explicit override is diagnosed, not replaced by a global reader',async t=>{
  const f=await fixture(t,{override:{mode:'balanced',origin,channel:'bad'}});
  assert.equal((await f.send()).reason,'thread-invalid-binding');
  assert.equal(f.hostCalls,0);assert.equal(f.requests,0);
});
test('global opt-out never invokes native host',async t=>{
  const f=await fixture(t,{fault:'disabled'});
  assert.equal((await f.send()).reason,'global-disabled');
  assert.equal(f.hostCalls,0);assert.equal(f.requests,0);
});
test('concurrent opt-out during host recovery aborts before reading task data',async t=>{
  const f=await fixture(t,{changeDuringRecovery:true});
  const result=await f.send();
  assert.equal(result.paired,false);
  assert.equal(result.reason,'settings-changed');
  assert.equal(f.local[globalKey].enabled,false);
  assert.equal(f.hostCalls,1);
});
test('missing tab URL metadata can use the trusted same-frame sender URL, but not a different known route',async t=>{
  const f=await fixture(t,{fault:'valid'});
  assert.equal((await f.send(thread,''))?.snapshot?.percent,33);
  assert.equal(await f.send(thread,'https://chatgpt.com/c/'+other),null);
  assert.equal(await f.send(other),null);
});

test('stale native credential can recover for an already validated claim, without rewriting the ticket',async t=>{
  const f=await fixture(t,{fault:'stale'});
  const result=await f.send(thread,'https://chatgpt.com/c/'+thread,{type:'native-claim',ticket:'a'.repeat(64)});
  assert.equal(result.ok,true);assert.equal(result.credentialRecovery,'verified');assert.equal(f.hostCalls,1);
  assert.deepEqual(f.local,f.original);
});
