import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { extractNativeClaim, createNativeClaimGuard } from './native-bridge.mjs';
import { sanitizeTrace } from './native-diagnostics.mjs';
import { nativeSnapshot } from './native-client.mjs';
import { createNativeSessionRouter } from '../native-session.mjs';
import { handleNativeRequest } from '../native-http.mjs';

// The actual Edge trace showed a nested connector-id sandbox, not a BODY
// portal. The hostname identifier is synthetic because the console truncated it.
const host = 'https://connector-id-a6452700-0000-4000-8000-000000000000.web-sandbox.oaiusercontent.com';
const flags = 'allow-scripts allow-same-origin allow-forms';
const ticket = 'a'.repeat(64), reader = 'b'.repeat(64), key = 'c'.repeat(64);
const route = '12345678-1234-1234-1234-123456789abc', other = '22345678-1234-1234-1234-123456789abc';
function fixture({ outer=host, origin=host, sandbox=flags, nested=true, bodyLevel=false, user=false, hidden=false, attached=true }={}) {
  const top={}, body={}, root={parent:top}, child={parent:root};
  const frame={contentWindow:root, parentElement:bodyLevel?body:{}, isConnected:attached,
    src:outer+'/frame', getAttribute:name=>name==='sandbox'?sandbox:null,
    closest:selector=>selector.includes('"user"')&&user?{}:selector.includes('hidden')&&hidden?{}:null};
  const doc={body,visibilityState:'visible',querySelectorAll:()=>[frame]};
  top[0]=root;top.length=1;root[0]=child;root.length=1;child.length=0;
  const event=(value=ticket)=>({source:nested?child:root,origin,data:{type:'ctp-native-claim-v1',ticket:value}});
  return {top,root,child,frame,doc,event};
}
function extract(f, value=ticket) {
  let stage;
  const result=extractNativeClaim(f.event(value),f.top,f.doc,s=>stage=s);
  return {result,stage};
}
test('observed nested connector sandbox can offer a ticket without an assistant ancestor',()=>{
  assert.deepEqual(extract(fixture()),{result:ticket,stage:'connector-offer-validated'});
  // Sandbox token order has no meaning.
  assert.equal(extract(fixture({sandbox:'allow-forms allow-scripts allow-same-origin'})).result,ticket);
});
test('connector origin and outer origin must match; wrong schemes, hosts, sandbox and sources are rejected',()=>{
  for(const options of [
    {origin:'https://connector-id-other.web-sandbox.oaiusercontent.com'},
    {origin:'null'}, {origin:'https://chatgpt.com'},
    {origin:host+'.evil.example',outer:host+'.evil.example'},
    {origin:'https://other.web-sandbox.oaiusercontent.com',outer:'https://other.web-sandbox.oaiusercontent.com'},
    {origin:host.replace('https:','http:'),outer:host.replace('https:','http:')},
    {outer:host.replace('https://','https://person@')},
    {sandbox:null}, {sandbox:'allow-scripts'}, {sandbox:flags+' allow-popups'},
    {nested:false}, {bodyLevel:true}, {user:true}, {hidden:true}, {attached:false}
  ]) assert.equal(extract(fixture(options)).result,null,JSON.stringify(options));
  assert.equal(extract(fixture(),'bad').result,null);
});
test('diagnostic distinguishes a mismatched connector origin and sandbox instead of generic rejection',()=>{
  assert.equal(extract(fixture({origin:'https://connector-id-other.web-sandbox.oaiusercontent.com'})).stage,'connector-origin-mismatch');
  assert.equal(extract(fixture({sandbox:'allow-scripts'})).stage,'connector-sandbox-mismatch');
  for(const stage of ['connector-origin-mismatch','connector-frame-mismatch','connector-sandbox-mismatch','connector-offer-validated'])
    assert.equal(sanitizeTrace({stage,offers:1}).stage,stage);
});
test('retained old sender cannot claim a different SPA route',()=>{
  const f=fixture(),guard=createNativeClaimGuard();
  guard.observeRoute(f.top,route);
  assert.equal(guard.claim(f.event(),f.top,f.doc,route),ticket);
  guard.observeRoute(f.top,other);
  let stage;
  assert.equal(guard.claim(f.event(),f.top,f.doc,other,s=>stage=s),null);
  assert.equal(stage,'frame-stale-route');
});
test('observed nested connector route passes authorized loopback claim and returns updated real task rows',async t=>{
  const values=new Map();
  const router=createNativeSessionRouter({store:{report:(id,view)=>values.set(id,view),read:id=>values.get(id)??null}});
  const metadata={'openai/subject':'test-subject','openai/session':'test-session'};
  const initial={turnId:'turn-connector-test',sequence:0,status:'running',elapsed:4,tasks:[{title:'Milestone A',status:'completed'},{title:'Milestone B',status:'in_progress'}],completed:1,percent:50};
  const finished={...initial,sequence:1,status:'ended',elapsed:8,tasks:initial.tasks.map(x=>({...x,status:'completed'})),completed:2,percent:100};
  router.report(metadata,initial);
  const realTicket=router.issue(metadata);
  const server=createServer(async(req,res)=>{if(!await handleNativeRequest(req,res,router,key))res.writeHead(404).end();});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
  const pair={mode:'balanced',channel:reader,installKey:key,origin:'http://127.0.0.1:'+server.address().port};
  const request=(url,options)=>fetch(url,{...options,headers:{...options.headers,Origin:'chrome-extension://'+'a'.repeat(32)}});
  const f=fixture();
  const offer=extract(f,realTicket).result;
  assert.equal(offer,realTicket);
  assert.equal((await nativeSnapshot(pair,{type:'native-claim',ticket},false,request)).ok,false);
  assert.equal((await nativeSnapshot({...pair,installKey:'d'.repeat(64)},{type:'native-claim',ticket:offer},false,request)).http,401);
  assert.equal((await nativeSnapshot(pair,{type:'native-claim',ticket:offer},false,request)).ok,true);
  assert.deepEqual((await nativeSnapshot(pair,{type:'snapshot'},false,request)).snapshot,initial);
  router.report(metadata,finished);
  assert.deepEqual((await nativeSnapshot(pair,{type:'snapshot'},false,request)).snapshot,finished);
  const otherPair={...pair,channel:'e'.repeat(64)};
  assert.equal((await nativeSnapshot(otherPair,{type:'native-claim',ticket:offer},false,request)).ok,false);
  assert.equal((await nativeSnapshot(otherPair,{type:'snapshot'},false,request)).snapshot,null);
});
