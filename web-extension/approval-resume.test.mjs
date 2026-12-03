import test from 'node:test';
import assert from 'node:assert/strict';
import { createTurnLifecycle } from './turn-lifecycle.mjs';
// Simulate a host approval dialog hiding Stop for longer than the idle grace.
const initial = { turnId:'approval-turn-123', status:'running', elapsed:1, tasks:[{title:'Read files',status:'completed'},{title:'Write to GitHub',status:'in_progress'}],completed:1,hasUnknown:true,percent:null };
const advanced = {...initial,elapsed:30,tasks:initial.tasks.map(t=>({...t,status:'completed'})),completed:2,hasUnknown:false,percent:100};
test('same turn must not be retired merely because host activity pauses and resumes', () => {
  let now=1000;const turn=createTurnLifecycle({clock:()=>now});
  turn.begin();turn.receive(initial,{busy:true});
  now+=1000;turn.receive(initial,{busy:false});
  now+=3000;turn.receive(initial,{busy:false});
  assert.equal(turn.snapshot('detailed').status,'interrupted');
  now+=1000;turn.observeBusy(true);
  assert.ok(!turn.retiredIds().includes(initial.turnId),'current MCP turn must not be retired on resumed activity');
  turn.receive(advanced,{busy:true});
  assert.equal(turn.snapshot('detailed').turnId,initial.turnId);
  assert.equal(turn.snapshot('detailed').completed,2);
});

test('resume with only advancing relay clocks preserves frozen rows and labels them as last report',()=>{
  let now=1000;const turn=createTurnLifecycle({clock:()=>now});
  turn.begin();turn.receive(initial,{busy:true});
  now+=1000;turn.receive(initial,{busy:false});
  now+=3000;turn.receive(initial,{busy:false});
  const frozen=turn.snapshot('detailed');
  now+=30000;turn.observeBusy(true);
  turn.receive({...initial,elapsed:34,tasks:initial.tasks.map(t=>({...t,seconds:34}))},{busy:true});
  const waiting=turn.snapshot('detailed');
  assert.equal(waiting.resumePending,true);
  assert.equal(waiting.status,'interrupted');
  assert.equal(waiting.elapsed,frozen.elapsed);
  assert.deepEqual(waiting.tasks,frozen.tasks);
  turn.receive(advanced,{busy:true});
  assert.equal(turn.snapshot('detailed').status,'running');
  assert.notEqual(turn.snapshot('detailed').resumePending,true);
  assert.equal(turn.snapshot('detailed').completed,2);
});

test('an explicit new send still retires interrupted or resume-pending rows',()=>{
  let now=1000;const turn=createTurnLifecycle({clock:()=>now});
  turn.begin();turn.receive(initial,{busy:true});
  now+=1000;turn.receive(initial,{busy:false});
  now+=3000;turn.receive(initial,{busy:false});
  turn.observeBusy(true);
  turn.begin('send');turn.receive(advanced,{busy:true});
  assert.equal(turn.snapshot('detailed').tasks.length,0);
  assert.ok(turn.retiredIds().includes(initial.turnId));
  const next={...initial,turnId:'fresh-turn-123',tasks:[{title:'New request',status:'in_progress'}],completed:0};
  turn.receive(next,{busy:true});
  assert.equal(turn.snapshot('detailed').turnId,next.turnId);
});

test('new relay turn replaces resume-pending rows even when a trusted send was missed',()=>{
  let now=1000;const turn=createTurnLifecycle({clock:()=>now});
  turn.begin();turn.receive(initial,{busy:true});
  now+=1000;turn.receive(initial,{busy:false});
  now+=3000;turn.receive(initial,{busy:false});
  turn.observeBusy(true);
  const next={...initial,turnId:'fresh-turn-123',tasks:[{title:'New request',status:'in_progress'}],completed:0};
  turn.receive(next,{busy:true});
  assert.equal(turn.snapshot('detailed').turnId,next.turnId);
  assert.ok(turn.retiredIds().includes(initial.turnId));
  turn.receive(advanced,{busy:true});
  assert.equal(turn.snapshot('detailed').turnId,next.turnId);
});

test('terminal MCP reports still settle the original paused turn and never revive',()=>{
  let now=1000;const turn=createTurnLifecycle({clock:()=>now});
  turn.begin();turn.receive(initial,{busy:true});
  now+=1000;turn.receive(initial,{busy:false});
  now+=3000;turn.receive(initial,{busy:false});
  turn.observeBusy(true);
  turn.receive({...advanced,status:'ended'},{busy:true});
  assert.equal(turn.snapshot('detailed').status,'ended');
  assert.equal(turn.snapshot('detailed').completed,2);
  turn.receive(initial,{busy:true});
  assert.equal(turn.snapshot('detailed').status,'ended');
  turn.receive({...advanced,status:'ended'},{busy:false});
  turn.observeBusy(true);
  assert.equal(turn.snapshot('detailed').tasks.length,0);
});

test('a lost connection while resuming displays last report as unavailable, not live',()=>{
  let now=1000;const turn=createTurnLifecycle({clock:()=>now});
  turn.begin();turn.receive(initial,{busy:true});
  now+=1000;turn.receive(initial,{busy:false});
  now+=3000;turn.receive(initial,{busy:false});
  turn.receive(null,{busy:true,error:true});
  assert.equal(turn.snapshot('detailed').status,'unavailable');
  assert.equal(turn.snapshot('detailed').tasks.length,2);
  assert.notEqual(turn.snapshot('detailed').resumePending,true);
  turn.receive(advanced,{busy:true});
  assert.equal(turn.snapshot('detailed').status,'running');
});

// Use the actual composer renderer with the minimum DOM needed by its contract.
import { mountComposerProgress } from '../composer-progress.mjs';
function fixture(language) {
  const node = () => ({children:[],style:{},dataset:{},attributes:{},
    append(...children){this.children.push(...children);},
    replaceChildren(...children){this.children=children;},
    setAttribute(k,v){this.attributes[k]=v;},removeAttribute(k){delete this.attributes[k];},remove(){}});
  let panel;
  const composer={parentElement:{},ownerDocument:{createElement:node},before(p){panel=p;}};
  const renderer=mountComposerProgress(composer,{language});
  return {renderer,panel,status:()=>panel.children[0].children[0].textContent,
    percent:()=>panel.children[0].children[2],rows:()=>panel.children[2]};
}

test('real renderer retains the same rows across approval pause and labels frozen data in both languages',()=>{
  for (const [language,waiting,working] of [
    ['en','Activity resumed · last confirmed report','Working'],
    ['zh-TW','活動已恢復 · 最後確認的回報','處理中'],
  ]) {
    let now=1000;const turn=createTurnLifecycle({clock:()=>now}), f=fixture(language);
    turn.begin();turn.receive(initial,{busy:true});f.renderer.update(turn.snapshot('detailed'));
    const originalRow=f.rows().children[0];
    now+=1000;turn.receive(initial,{busy:false});now+=3000;turn.receive(initial,{busy:false});
    turn.observeBusy(true);f.renderer.update(turn.snapshot('detailed'));
    assert.ok(f.status().startsWith(waiting));
    assert.equal(f.rows().children.length,2);
    assert.equal(f.rows().children[0],originalRow);
    assert.equal(f.panel.children[1].value,50);
    turn.receive(advanced,{busy:true});f.renderer.update(turn.snapshot('detailed'));
    assert.ok(f.status().startsWith(working));
    assert.equal(f.rows().children[0],originalRow);
    assert.equal(f.panel.children[1].value,100);
  }
});
