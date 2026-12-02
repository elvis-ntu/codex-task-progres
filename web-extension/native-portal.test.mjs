import test from 'node:test';
import assert from 'node:assert/strict';
import {extractNativeClaim} from './native-bridge.mjs';
import {createNativeSessionRouter} from '../native-session.mjs';
import {handleNativeRequest} from '../native-http.mjs';
import {nativeSnapshot} from './native-client.mjs';
import {createServer} from 'node:http';
import {once} from 'node:events';

const ticket='a'.repeat(64), reader='b'.repeat(64), key='c'.repeat(64);
const widgetOrigin='https://mcp-endpoint-0123456789abcdef0123456789abcdef.web-sandbox.oaiusercontent.com';
const thread='12345678-1234-1234-1234-123456789abc', other='22345678-1234-1234-1234-123456789abc';
// Actual observed outer layout: IFRAME -> BODY -> HTML. The sender can be a
// nested widget; these are fixtures, not a capture of the actual sender origin.
function fixture({host='https://chatgpt.com', sandbox=null, origin=widgetOrigin, nested=true, hidden=false, attached=true, directBody=true}={}) {
  const top={}, body={}, root={parent:top}, child={parent:root};
  const frame={contentWindow:root, parentElement:directBody?body:{}, isConnected:attached,
    src:host+'/frame', getAttribute:name=>name==='sandbox'?sandbox:null,
    closest:selector=>selector.includes('hidden')&&hidden?{}:null};
  const doc={body,visibilityState:'visible',querySelectorAll:()=>[frame]};
  const event=(value=ticket)=>({source:nested?child:root,origin,data:{type:'ctp-native-claim-v1',ticket:value}});
  return {top,body,root,child,frame,doc,event};
}
function claim(f,value=ticket) {return extractNativeClaim(f.event(value),f.top,f.doc);}
test('observed first-party BODY portal may carry a real widget offer without assistant ancestor',()=>{
  assert.equal(claim(fixture()),ticket);
  assert.equal(claim(fixture({host:'https://cdn.platform.openai.com',sandbox:'allow-scripts',origin:'null'})),ticket);
  assert.equal(claim(fixture({host:'https://chatgpt.com',origin:'https://chatgpt.com',nested:false})),ticket);
  assert.equal(claim(fixture({origin:'null',nested:true})),ticket);
});
test('unknown hosts, lookalikes, bad sandbox and untrusted event origins fail closed',()=>{
  for(const options of [
    {host:'https://example.com'}, {host:'https://chatgpt.com.evil.example'},
    {host:'https://cdn.platform.openai.com',sandbox:'allow-scripts allow-same-origin',origin:'null'},
    {host:'https://cdn.platform.openai.com',sandbox:null},
    {origin:'https://evil.example'}, {origin:'https://x.web-sandbox.oaiusercontent.com.evil.example'},
    {origin:'null',nested:false}, {directBody:false}, {attached:false}, {hidden:true},
  ]) assert.equal(claim(fixture(options)),null,JSON.stringify(options));
});
test('real relay accepts a portal offer only with a valid ticket and installation credential; reader isolation and real task rows preserved',async t=>{
  const storeMap=new Map();
  const store={report:(channel,view)=>storeMap.set(channel,view),read:channel=>storeMap.get(channel)??null};
  const router=createNativeSessionRouter({store});
  const session={'openai/subject':'subject','openai/session':'session-a'};
  const view={turnId:'turn-portal-test',sequence:0,status:'running',elapsed:5,tasks:[{title:'Real milestone',status:'in_progress'}],completed:0,percent:null};
  router.report(session,view);
  const realTicket=router.issue(session);
  const server=createServer(async(req,res)=>{if(!await handleNativeRequest(req,res,router,key))res.writeHead(404).end();});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
  const pair={mode:'balanced',channel:reader,installKey:key,origin:'http://127.0.0.1:'+server.address().port};
  const request=(url,options)=>fetch(url,{...options,headers:{...options.headers,Origin:'chrome-extension://'+'a'.repeat(32)}});
  const f=fixture();
  const offer=claim(f,realTicket);
  assert.equal(offer,realTicket);
  const fabricated=await nativeSnapshot(pair,{type:'native-claim',ticket},false,request);
  assert.equal(fabricated.ok,false);
  const wrongKey=await nativeSnapshot({...pair,installKey:'d'.repeat(64)},{type:'native-claim',ticket:offer},false,request);
  assert.equal(wrongKey.http,401);
  assert.equal((await nativeSnapshot(pair,{type:'native-claim',ticket:offer},false,request)).ok,true);
  assert.deepEqual((await nativeSnapshot(pair,{type:'snapshot'},false,request)).snapshot,view);
  const differentReader={...pair,channel:'e'.repeat(64)};
  assert.equal((await nativeSnapshot(differentReader,{type:'native-claim',ticket:offer},false,request)).ok,false);
  assert.equal((await nativeSnapshot(differentReader,{type:'snapshot'},false,request)).snapshot,null);
});

test('same document SPA navigation rejects retained old sender, accepts a genuinely new nested widget',async()=>{
  const {createNativeClaimGuard}=await import('./native-bridge.mjs');
  const f=fixture(), guard=createNativeClaimGuard();
  // The outer portal may be retained by the host on SPA navigation.
  f.top.length=1; f.top[0]=f.root; f.root.length=1; f.root[0]=f.child;
  guard.observeRoute(f.top,thread);
  assert.equal(guard.claim(f.event(),f.top,f.doc,thread),ticket);
  guard.observeRoute(f.top,other);
  let reason;
  assert.equal(guard.claim(f.event(),f.top,f.doc,other,value=>reason=value),null);
  assert.equal(reason,'frame-stale-route');
  const fresh={parent:f.root,length:0}; f.root[1]=fresh; f.root.length=2;
  guard.observeRoute(f.top,other);
  assert.equal(guard.claim({...f.event(),source:fresh},f.top,f.doc,other),ticket);
});
