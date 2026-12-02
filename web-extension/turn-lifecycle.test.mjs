import test from 'node:test';
import assert from 'node:assert/strict';
import { createTurnLifecycle } from './turn-lifecycle.mjs';

const old = { turnId:'old-turn',status:'ended',elapsed:8,tasks:[{title:'Old task',status:'completed'}],completed:1,hasUnknown:false,percent:100 };
const next = { ...old,turnId:'new-turn',status:'running',elapsed:1,tasks:[{title:'New task',status:'in_progress'}],completed:0,hasUnknown:true,percent:null };

test('sending starts at zero and suppresses all delayed snapshots from the previous turn', () => {
  let now=1000;
  const turn=createTurnLifecycle({clock:()=>now});
  turn.receive(old,{busy:false});
  assert.equal(turn.snapshot('balanced').percent,100);
  turn.begin();
  assert.equal(turn.snapshot('balanced').elapsed,0);
  assert.equal(turn.snapshot('balanced').status,'running');
  assert.equal(turn.snapshot('balanced').tasks.length,0);
  turn.receive(old,{busy:true});
  now+=1000;
  turn.receive(old,{busy:false});
  assert.equal(turn.snapshot('balanced').status,'unreported');
  turn.receive(old,{busy:false});
  assert.equal(turn.snapshot('balanced').percent,null);
  turn.receive(next,{busy:false});
  assert.equal(turn.snapshot('balanced').turnId,next.turnId);
  assert.equal(turn.snapshot('balanced').tasks[0].title,'New task');
});

test('an ordinary short answer needs no MCP report, and reconnect does not restore old rows', () => {
  let now=1000;
  const turn=createTurnLifecycle({clock:()=>now});
  turn.receive(old,{busy:false});
  turn.begin();
  now+=3000;
  turn.receive(old,{busy:false});
  assert.equal(turn.snapshot('balanced').status,'unreported');
  turn.receive(null,{busy:false,error:true});
  assert.equal(turn.snapshot('balanced').tasks.length,0);
  turn.receive(old,{busy:false});
  assert.equal(turn.snapshot('balanced').tasks.length,0);
});

test('retired IDs stay suppressed across page reload', () => {
  const turn=createTurnLifecycle();
  turn.receive(old,{busy:false});
  turn.begin();
  const restored=createTurnLifecycle();
  restored.restoreRetired(turn.retiredIds());
  restored.receive(old,{busy:false});
  assert.equal(restored.snapshot('balanced').tasks.length,0);
  restored.receive(next,{busy:false});
  assert.equal(restored.snapshot('balanced').turnId,next.turnId);
});

test('host busy control resets even without a captured send event', () => {
  const turn=createTurnLifecycle();
  turn.receive(old,{busy:false});
  turn.observeBusy(true);
  assert.equal(turn.snapshot('balanced').status,'running');
  assert.equal(turn.snapshot('balanced').tasks.length,0);
  turn.receive(old,{busy:true});
  assert.equal(turn.snapshot('balanced').percent,null);
});
