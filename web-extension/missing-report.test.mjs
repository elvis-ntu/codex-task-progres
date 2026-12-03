import test from 'node:test';
import assert from 'node:assert/strict';
import { createTurnLifecycle } from './turn-lifecycle.mjs';

const old = { turnId:'previous-turn',status:'ended',elapsed:8,tasks:[{title:'Old task',status:'completed'}],completed:1,hasUnknown:false,percent:100 };
const live = { turnId:'current-turn',status:'running',elapsed:1,tasks:[{title:'Verified new task',status:'in_progress'}],completed:0,hasUnknown:true,percent:null };

test('a new unreported Balanced or Detailed turn exposes its missing-report state without stale rows', () => {
  for (const mode of ['balanced','detailed']) {
    let now=1000;
    const turn=createTurnLifecycle({clock:()=>now});
    turn.receive(old,{busy:false});
    turn.begin();
    now+=23000;
    turn.receive(old,{busy:true});
    const snapshot=turn.snapshot(mode);
    assert.equal(snapshot.status,'running');
    assert.equal(snapshot.reportPending,true);
    assert.equal(snapshot.elapsed,23);
    assert.deepEqual(snapshot.tasks,[]);
    assert.equal(snapshot.percent,null);
    turn.receive(null,{busy:true});
    assert.equal(turn.snapshot(mode).reportPending,true);
    turn.receive(live,{busy:true});
    assert.notEqual(turn.snapshot(mode).reportPending,true);
    assert.equal(turn.snapshot(mode).tasks[0].title,'Verified new task');
    turn.receive(null,{busy:true,error:true});
    assert.equal(turn.snapshot(mode).status,'unavailable');
    assert.equal(turn.snapshot(mode).tasks[0].title,'Verified new task');
    turn.receive(live,{busy:true});
    assert.equal(turn.snapshot(mode).status,'running');
    assert.equal(turn.snapshot(mode).tasks[0].title,'Verified new task');
  }
});

test('Eco, idle and stopped unreported turns do not claim to await a task report', () => {
  const turn=createTurnLifecycle();
  assert.notEqual(turn.snapshot('detailed').reportPending,true);
  turn.begin();
  turn.observeBusy(true);
  assert.notEqual(turn.snapshot('eco').reportPending,true);
  assert.equal(turn.snapshot('balanced').reportPending,true);
  turn.observeBusy(false);
  assert.equal(turn.snapshot('balanced').status,'unreported');
  assert.notEqual(turn.snapshot('balanced').reportPending,true);
});

test('a relay failure is not mislabeled as an absent report', () => {
  const turn=createTurnLifecycle();
  turn.begin();
  turn.receive(null,{busy:true,error:true});
  assert.equal(turn.snapshot('detailed').status,'unavailable');
  assert.notEqual(turn.snapshot('detailed').reportPending,true);
});

// Exercise the real composer renderer, with a minimal DOM fixture.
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

test('composer distinguishes missing reports from Eco and real task progress in both languages', () => {
  for (const [language,waiting,working] of [
    ['en','Working · no task report yet','Working'],
    ['zh-TW','處理中 · 尚未收到任務回報','處理中'],
  ]) {
    const f=fixture(language), turn=createTurnLifecycle();
    turn.begin(); turn.observeBusy(true);
    f.renderer.update(turn.snapshot('detailed'));
    assert.equal(f.status(),waiting);
    assert.equal(f.percent().hidden,true);
    assert.equal(f.rows().hidden,true);
    f.renderer.update(turn.snapshot('eco'));
    assert.equal(f.status(),working);
    turn.receive(live,{busy:true});
    f.renderer.update(turn.snapshot('detailed'));
    assert.notEqual(f.status(),waiting);
    assert.equal(f.rows().hidden,false);
    assert.equal(f.rows().children.length,1);
    assert.equal(f.rows().children[0].children[1].textContent,'Verified new task');
  }
});
