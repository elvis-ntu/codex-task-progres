import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {widgetHtml} from './native-widget.mjs';
const ticket='a'.repeat(64);
const envelope={_meta:{'ctp/claim':ticket}};
// Execute the actual HTML inline script against a deterministic host fixture.
function fixture(metadata) {
  let now=0, serial=0;
  const timers=new Map(), listeners=new Map(), sent=[], host=[], status={textContent:'Connecting Task Progress...'};
  const parent={postMessage:(message,origin)=>host.push({message,origin})};
  const top={postMessage:(message,origin)=>sent.push({message,origin})};
  const window={parent,top,openai:metadata===undefined?undefined:{toolResponseMetadata:metadata},addEventListener:(type,fn)=>listeners.set(type,fn)};
  const context={window,document:{getElementById:()=>status},setInterval:(fn,ms)=>{const id=++serial;timers.set(id,{fn,ms,next:now+ms});return id;},clearInterval:id=>timers.delete(id),setTimeout:(fn,ms)=>{const id=++serial;timers.set(id,{fn,ms:0,next:now+ms});return id;},clearTimeout:id=>timers.delete(id)};
  vm.runInNewContext(widgetHtml.match(/<script>([\s\S]*?)<\/script>/)[1],context);
  function tick(ms){const until=now+ms;for(;;){const next=[...timers.entries()].sort((a,b)=>a[1].next-b[1].next)[0];if(!next||next[1].next>until)break;const [id,timer]=next;now=timer.next;if(timer.ms)timer.next+=timer.ms;else timers.delete(id);timer.fn();}now=until;}
  const emit=(type,event)=>listeners.get(type)?.(event);
  const message=(data,source=parent,origin='https://chatgpt.com')=>emit('message',{source,origin,data});
  return {window,parent,top,sent,host,status,tick,emit,message};
}
test('already available canonical widget metadata is sufficient without a notification',()=>{
  const f=fixture({status:'success',mcp_tool_result:envelope});
  f.tick(2000);
  assert.equal(f.sent.length>0,true,'widget must offer the preloaded claim');
  assert.equal(f.sent[0].message.ticket,ticket);
  assert.equal(f.sent[0].origin,'https://chatgpt.com');
});
test('MCP notification still delivers a claim and trusted acknowledgement stops retries',()=>{
  const f=fixture();
  f.message({jsonrpc:'2.0',id:1,result:{}});
  assert.equal(f.host.some(x=>x.message.method==='ui/notifications/initialized'),true);
  f.message({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:envelope});
  assert.equal(f.sent.length,1);
  f.message({type:'ctp-native-ack-v1'},f.top,'https://wrong.example');
  f.tick(1500);assert.equal(f.sent.length,2);
  f.message({type:'ctp-native-ack-v1'},f.top);
  f.tick(5000);assert.equal(f.sent.length,2);assert.match(f.status.textContent,/connected/i);
});
test('missing result is diagnosed rather than spinning forever',()=>{
  const f=fixture();f.tick(15000);assert.match(f.status.textContent,/no tool result|unavailable|timed out/i);assert.equal(f.sent.length,0);
});
test('late host globals supply metadata without a duplicate offer loop',()=>{
  const f=fixture();f.tick(1000);
  const metadata={call_tool_result:{mcp_tool_result:envelope}};
  f.window.openai={toolResponseMetadata:metadata};
  f.emit('openai:set_globals',{detail:{globals:{toolResponseMetadata:metadata}}});
  assert.equal(f.sent.length,1);
  f.message({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:envelope});
  assert.equal(f.sent.length,1);
  f.tick(1500);assert.equal(f.sent.length,2);
  f.message({type:'ctp-native-ack-v1'},f.top);
  f.emit('openai:set_globals',{detail:{globals:{toolResponseMetadata:metadata}}});
  f.tick(5000);assert.equal(f.sent.length,2);
});
test('untrusted source and malformed results never send a claim',()=>{
  const f=fixture();
  f.message({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:envelope},{});
  f.message({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{_meta:{'ctp/claim':'invalid'}}});
  f.tick(15000);assert.equal(f.sent.length,0);assert.match(f.status.textContent,/missing link metadata/);
});
test('unacknowledged claim expires and a hidden or torn-down widget stops offering',()=>{
  const f=fixture({mcp_tool_result:envelope});f.tick(65000);
  assert.equal(f.sent.length,40);assert.match(f.status.textContent,/acknowledgement timed out/);
  const g=fixture({mcp_tool_result:envelope});g.emit('pagehide',{});g.tick(100000);assert.equal(g.sent.length,1);
});
