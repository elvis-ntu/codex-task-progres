import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createNativeSessionRouter} from './native-session.mjs';
import {handleNativeRequest} from './native-http.mjs';
const cap='a'.repeat(64),other='b'.repeat(64),origin='chrome-extension://'+'a'.repeat(32),installKey='d'.repeat(64);
async function serve(t,enabled=true){
  const records=new Map();const store={report(c,r){records.set(c,r);},read(c){return records.get(c)??null;}};
  const router=enabled?createNativeSessionRouter({store}):null;
  const server=createServer(async(req,res)=>{if(!await handleNativeRequest(req,res,router,installKey))res.writeHead(404).end();});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
  return {router,url:'http://127.0.0.1:'+server.address().port};
}
const get=(url,channel=cap)=>fetch(url+'/native-progress-state',{headers:{Authorization:'Bearer '+channel,'X-Task-Progress-Install-Key':installKey}});
const claim=(url,ticket,channel=cap,caller=origin)=>fetch(url+'/native-claim',{method:'POST',headers:{Authorization:'Bearer '+channel,'X-Task-Progress-Install-Key':installKey,Origin:caller,'Content-Type':'application/json'},body:JSON.stringify({ticket})});
test('HTTP claim never exposes progress before a verified ticket; isolated reader works after claim',async t=>{
  const {router,url}=await serve(t);const meta={'openai/subject':'subject','openai/session':'session'};
  router.report(meta,{turnId:'test-turn',status:'running',tasks:[]});
  const ticket=router.issue(meta);
  assert.equal((await fetch(url+'/native-progress-state')).status,401);
  assert.equal(await (await get(url)).json(),null);
  assert.equal((await fetch(url+'/native-claim',{method:'POST',headers:{Authorization:'Bearer '+cap,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({ticket})})).status,401);
  assert.equal((await claim(url,ticket,cap,'https://example.com')).status,403);
  assert.equal((await claim(url,'c'.repeat(64))).status,409);
  assert.equal((await claim(url,ticket)).status,200);
  assert.equal((await (await get(url)).json()).status,'running');
  assert.equal(await (await get(url,other)).json(),null);
  assert.equal((await claim(url,ticket,other)).status,409);
});
test('native disabled is distinct from an unlinked session; invalid HTTP input fails closed',async t=>{
  const disabled=await serve(t,false);assert.equal((await get(disabled.url)).status,404);
  const {url}=await serve(t);assert.equal((await fetch(url+'/native-claim',{headers:{'X-Task-Progress-Install-Key':installKey}})).status,405);
  const bad=await fetch(url+'/native-claim',{method:'POST',headers:{Authorization:'Bearer '+cap,'X-Task-Progress-Install-Key':installKey,Origin:origin,'Content-Type':'application/json'},body:'{}'});
  assert.equal(bad.status,400);
});
