import test from 'node:test';
import assert from 'node:assert/strict';
import {composerTransportError, sanitizeTrace, diagnosticKey, recordNativePoll, readNativePoll} from './native-diagnostics.mjs';
import {extractNativeClaim} from './native-bridge.mjs';
const thread='12345678-1234-1234-1234-123456789abc';
const ticket='a'.repeat(64);
const data={type:'ctp-native-claim-v1',ticket};
function storage() {
  const values={};let writes=0;
  return {values,get writes(){return writes;},get:async key=>({[key]:values[key]}),set:async next=>{writes++;Object.assign(values,next);}};
}
test('classify popup errors without returning raw errors or credentials',()=>{
  for(const [message,code] of [['Could not establish connection. Receiving end does not exist.','no-message-receiver'],['The message port closed before a response was received.','message-channel-closed'],['Extension context invalidated.','extension-context-invalidated'],['Cannot access contents of url '+ticket,'permission-denied'],[ticket,'unknown-message-error']])assert.equal(composerTransportError(new Error(message)),code);
});
test('worker fallback is current-tab and conversation scoped and discloses no secret data',async()=>{
  const s=storage();const result={relayHttp:200,snapshot:{status:'running',tasks:[{title:ticket}]},binding:ticket};
  await recordNativePoll(s,1,thread,{stage:'frame-not-assistant',offers:2,ticket},result,1000);
  const report=await readNativePoll(s,1,thread,1250);
  assert.deepEqual(report,{stage:'worker-last-poll',ageMs:250,nativeTrace:{stage:'frame-not-assistant',offers:2,http:null},relayHttp:200,relayError:false,reportStatus:'running',tasks:1});
  assert.ok(!JSON.stringify(s.values).includes(ticket));
  assert.equal(await readNativePoll(s,2,thread),null);
  assert.equal(await readNativePoll(s,1,'other'),null);
  await recordNativePoll(s,1,thread,{stage:'frame-not-assistant',offers:2},result,2000);
  assert.equal(s.writes,1);
  await recordNativePoll(s,1,thread,{stage:'accepted',offers:2,http:200},result,3000);
  assert.equal(s.writes,2);
});
test('malformed trace is bounded, including unknown string fields',()=>{
  assert.deepEqual(sanitizeTrace({stage:ticket,offers:999999,http:900,secret:ticket}),{stage:'no-offer',offers:10000,http:null});
});
test('bridge rejection produces exact reason without weakening authorization',()=>{
  const win={},frame={parent:win},nested={parent:frame};
  let role=false,hidden=false;
  const element={contentWindow:frame,isConnected:true,closest:s=>s.includes('assistant')?(role?{}:null):hidden?{}:null};
  const doc={visibilityState:'visible',querySelectorAll:()=>[element]};const reasons=[];
  const check=(source=frame,payload=data)=>extractNativeClaim({source,data:payload},win,doc,reason=>reasons.push(reason));
  assert.equal(check(),null);assert.equal(reasons.at(-1),'frame-not-assistant');
  role=true;hidden=true;assert.equal(check(),null);assert.equal(reasons.at(-1),'frame-hidden');
  hidden=false;assert.equal(check(nested),ticket);assert.equal(reasons.at(-1),'offer-validated');
  assert.equal(check(win),null);assert.equal(reasons.at(-1),'invalid-source');
  assert.equal(check(frame,{...data,ticket:'bad'}),null);assert.equal(reasons.at(-1),'invalid-ticket');
  assert.ok(!JSON.stringify(reasons).includes(ticket));
});

test('actual worker handler records a native snapshot and serves only its own popup',async()=>{
  const {makeGlobalSettings,globalKey}=await import('./pairing.mjs');
  const config=makeGlobalSettings(null,{enabled:true,mode:'balanced',nativeSession:true,installKey:ticket,origin:'http://127.0.0.1:8789'});
  const local={[globalKey]:config},session={};
  const store=data=>({get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>k in data).map(k=>[k,data[k]])),set:async next=>Object.assign(data,next),remove:async key=>{delete data[key];}});
  const originalChrome=globalThis.chrome,originalFetch=globalThis.fetch;
  let listener,onRemoved;
  const popup='chrome-extension://extension-id/popup.html',url='https://chatgpt.com/c/'+thread;
  globalThis.chrome={runtime:{id:'extension-id',getURL:()=>popup,onMessage:{addListener:fn=>{listener=fn;}}},storage:{local:store(local),session:store(session)},tabs:{onRemoved:{addListener:fn=>{onRemoved=fn;}}}};
  globalThis.fetch=async()=>({ok:true,status:200,json:async()=>null});
  const send=(message,sender)=>new Promise(resolve=>{if(!listener(message,sender,resolve))resolve(undefined);});
  try{
    await import('./background.mjs?diagnostic-integration');
    const query={type:'composer-worker-health',thread,tabId:1};
    const page={id:'extension-id',frameId:0,tab:{id:1,url},url};
    const ownPopup={id:'extension-id',url:popup};
    assert.equal(await send(query,ownPopup),null);
    const view=await send({type:'snapshot',thread,nativeTrace:{stage:'frame-not-assistant',offers:1}},page);
    assert.equal(view.snapshot,null);
    assert.equal(view.relayHttp,200);
    const health=await send(query,ownPopup);
    assert.equal(health.nativeTrace.stage,'frame-not-assistant');assert.equal(health.relayHttp,200);assert.equal(health.reportStatus,null);
    assert.equal(await send(query,page),undefined);
    assert.equal(await send(query,{...ownPopup,id:'other-extension'}),undefined);
    assert.equal(await send({...query,tabId:2},ownPopup),null);
    assert.ok(!JSON.stringify(session).includes(ticket));
    onRemoved(1);assert.equal(await send(query,ownPopup),null);
  }finally{globalThis.fetch=originalFetch;if(originalChrome===undefined)delete globalThis.chrome;else globalThis.chrome=originalChrome;}
});
