import test from 'node:test';
import assert from 'node:assert/strict';
import {handleReport,nativeInstructions} from './native-mcp.mjs';
import {mountComposerProgress} from './composer-progress.mjs';

const task={title:'Verify files',status:'in_progress',count:{done:1,total:3}};
const report={turnId:'detail-test-123',sequence:0,status:'running',tasks:[task]};
const response=(mode,update=report)=>handleReport(null,{report:()=>({linked:true,mode})},update,{}).content[0].text;

test('Detailed guidance explicitly requests the count field and measured checkpoints',()=>{
  assert.match(nativeInstructions,/count:\{done,total\}/);
  const instruction=response('detailed');
  assert.match(instruction,/count:\{done,total\}/);
  assert.match(instruction,/known measurable total/);
  assert.match(instruction,/never invent counts/i);
  assert.equal(response('balanced'),'OK');
  assert.equal(response('detailed',{...report,status:'ended'}),'OK');
});

// The real renderer is exercised; the DOM fixture implements its small contract.
function fixture(){
  const node=()=>({children:[],style:{},dataset:{},attributes:{},append(...children){this.children.push(...children);},replaceChildren(...children){this.children=children;},setAttribute(k,v){this.attributes[k]=v;},removeAttribute(k){delete this.attributes[k];},remove(){}});
  let panel;
  const renderer=mountComposerProgress({parentElement:{},ownerDocument:{createElement:node},before(p){panel=p;}},{language:'en'});
  return {renderer,row:()=>panel.children[2].children[0],summary:()=>panel.children[0].children[2]};
}
function snapshot(count,status='in_progress'){
  const percent=status==='completed'?100:count?Math.min(99,Math.floor(count.done*100/count.total)):null;
  return {turnId:report.turnId,status:status==='completed'?'ended':'running',elapsed:1,tasks:[{title:task.title,status,...(count?{count}:{})}],completed:status==='completed'?1:0,hasUnknown:percent===null,percent};
}

test('verified counts display 1/3, 2/3, 3/3 with actual percentages; unknown remains unknown',()=>{
  const f=fixture();
  for(const [done,percent] of [[1,33],[2,66],[3,100]]){
    f.renderer.update(snapshot({done,total:3},done===3?'completed':'in_progress'));
    assert.equal(f.row().children[3].textContent,percent+'%');
    assert.equal(f.row().children[4].textContent,done+'/3');
    assert.equal(f.row().children[2].children[0].style.width,percent+'%');
    assert.equal(f.summary().textContent,percent+'%');
  }
  f.renderer.update(snapshot(null));
  assert.equal(f.row().children[4].textContent,'');
  assert.equal(f.row().children[2].dataset.indeterminate,'true');
  assert.equal(f.row().children[2].children[0].style.width,'0%');
});
