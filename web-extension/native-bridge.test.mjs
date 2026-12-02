import test from 'node:test';
import assert from 'node:assert/strict';
import {extractNativeClaim} from './native-bridge.mjs';
const ticket='a'.repeat(64),data={type:'ctp-native-claim-v1',ticket};
function fixture({assistant=true,hidden=false}={}) {
  const win={},frame={parent:win},nested={parent:frame};
  const element={contentWindow:frame,isConnected:true,closest:s=>s.includes('assistant')?(assistant?{}:null):hidden?{}:null};
  const doc={visibilityState:'visible',querySelectorAll:()=>[element]};return {win,frame,nested,doc,element};
}
test('only an assistant-owned iframe, including nested host sandbox, can deliver a ticket',()=>{
  const {win,frame,nested,doc}=fixture();
  assert.equal(extractNativeClaim({source:frame,data},win,doc),ticket);
  assert.equal(extractNativeClaim({source:nested,data},win,doc),ticket);
  assert.equal(extractNativeClaim({source:win,data},win,doc),null);
  assert.equal(extractNativeClaim({source:{parent:win},data},win,doc),null);
  assert.equal(extractNativeClaim({source:frame,data:{...data,ticket:'fake'}},win,doc),null);
});
test('hidden, user-authored and detached frames cannot claim',()=>{
  for(const options of [{assistant:false},{hidden:true}]){
    const {win,frame,doc}=fixture(options);assert.equal(extractNativeClaim({source:frame,data},win,doc),null);
  }
  const {win,frame,doc,element}=fixture();element.isConnected=false;
  assert.equal(extractNativeClaim({source:frame,data},win,doc),null);
});
