import test from 'node:test';
import assert from 'node:assert/strict';
import { createTurnLifecycle } from './turn-lifecycle.mjs';

const ended = { turnId:'previous-report-123', status:'ended', elapsed:172, tasks:[{title:'Previous task',status:'completed'}], completed:1,hasUnknown:false,percent:100 };
const running = {...ended,status:'running',elapsed:10,tasks:[{title:'Previous task',status:'in_progress'}],completed:0,percent:null};

test('a terminal report observed while idle must not survive the next host busy edge',()=>{
  let now=1000;
  const turn=createTurnLifecycle({clock:()=>now});
  // Trusted send was observed, but the host busy control was missed for this turn.
  turn.begin();
  turn.receive(running,{busy:false});
  now+=172000;
  turn.receive(ended,{busy:false});
  assert.equal(turn.snapshot('balanced').percent,100);
  // The next request did not trigger a recognized send event.
  now+=2000;
  turn.receive(ended,{busy:true});
  const next=turn.snapshot('balanced');
  assert.equal(next.status,'running');
  assert.equal(next.tasks.length,0);
  assert.equal(next.percent,null);
});

test('terminal report during an active host turn keeps its final rows until the next turn',()=>{
  let now=1000;
  const turn=createTurnLifecycle({clock:()=>now});
  turn.begin();
  turn.receive(running,{busy:true});
  now+=172000;
  turn.receive(ended,{busy:true});
  assert.equal(turn.snapshot('balanced').percent,100);
  turn.receive(ended,{busy:false});
  now+=1000;
  turn.receive(ended,{busy:true});
  assert.equal(turn.snapshot('balanced').status,'running');
  assert.equal(turn.snapshot('balanced').tasks.length,0);
  assert.equal(turn.snapshot('balanced').percent,null);
});

test('unreported next turn stops without restoring the retired terminal rows',()=>{
  let now=1000;
  const turn=createTurnLifecycle({clock:()=>now});
  turn.begin();
  turn.receive(running,{busy:false});
  now+=172000;
  turn.receive(ended,{busy:false});
  now+=1000;
  turn.receive(ended,{busy:true});
  now+=4000;
  turn.receive(ended,{busy:false});
  assert.equal(turn.snapshot('balanced').status,'unreported');
  assert.equal(turn.snapshot('balanced').elapsed,4);
  assert.equal(turn.snapshot('balanced').tasks.length,0);
  assert.equal(turn.snapshot('balanced').percent,null);
  now+=20000;
  turn.receive(ended,{busy:false});
  assert.equal(turn.snapshot('balanced').elapsed,4);
  assert.equal(turn.snapshot('balanced').tasks.length,0);
});

test('a real next-turn report replaces the empty local observation',()=>{
  let now=1000;
  const turn=createTurnLifecycle({clock:()=>now});
  turn.begin();
  turn.receive(running,{busy:false});
  now+=172000;
  turn.receive(ended,{busy:false});
  now+=1000;
  turn.receive(ended,{busy:true});
  const next={...running,turnId:'new-report-123',tasks:[{title:'Current task',status:'in_progress'}]};
  turn.receive(next,{busy:true});
  assert.equal(turn.snapshot('balanced').turnId,next.turnId);
  assert.equal(turn.snapshot('balanced').tasks[0].title,'Current task');
  turn.receive(ended,{busy:true});
  assert.equal(turn.snapshot('balanced').turnId,next.turnId);
});
