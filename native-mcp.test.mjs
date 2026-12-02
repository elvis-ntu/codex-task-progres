import test from 'node:test';
import assert from 'node:assert/strict';
import {handleReport,registerNativeLink} from './native-mcp.mjs';
import {createNativeSessionRouter} from './native-session.mjs';
const metadata={'openai/subject':'subject','openai/session':'session'},cap='a'.repeat(64);
const report={turnId:'turn-1234',sequence:0,status:'running',tasks:[]};
test('legacy report remains compatible; missing native channel never guesses',()=>{
  let written;const store={report:(channel,update)=>written={channel,update}};
  assert.equal(handleReport(store,null,{...report,channel:cap},{}).content[0].text,'OK');
  assert.deepEqual(written,{channel:cap,update:report});
  assert.equal(handleReport(store,null,report,metadata).isError,true);
});
test('native reporter requests one link and UI metadata contains only correlation value',async()=>{
  const records=new Map();const store={report:(k,v)=>records.set(k,v),read:k=>records.get(k)??null};
  const native=createNativeSessionRouter({store});let tool,resource;
  registerNativeLink({registerResource:(...a)=>resource=a,registerTool:(...a)=>tool=a},native);
  assert.match(handleReport(store,native,report,metadata).content[0].text,/connect_task_progress/);
  assert.equal(tool[0],'connect_task_progress');assert.equal(tool[1]._meta.ui.resourceUri,resource[1]);
  const result=await tool[2]({}, {_meta:metadata});const ticket=result._meta['ctp/claim'];
  assert.match(ticket,/^[0-9a-f]{64}$/);assert.ok(!JSON.stringify(result.content).includes(ticket));
  assert.ok(native.claim(cap,ticket));
  assert.equal(handleReport(store,native,{...report,sequence:1,status:'ended'},metadata).content[0].text,'OK');
  assert.equal(native.read(cap).status,'ended');
  assert.equal((await tool[2]({}, {_meta:{}})).isError,true);
});
