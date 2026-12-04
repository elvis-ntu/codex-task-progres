import test from 'node:test';
import assert from 'node:assert/strict';
import { createTurnLifecycle } from './turn-lifecycle.mjs';

// Replay three reported milestones with host activity hidden by a tool/approval.
function frame(elapsed, n=0, status='running', turnId='home-turn-123') {
  return {turnId,status,elapsed,tasks:['Verify baseline','Repair installer','Verify release'].map((title,i)=>({title,status:i<n?'completed':i===n?'in_progress':'pending',count:null,seconds:i<=n?elapsed:null})),completed:n,hasUnknown:n<3,percent:n===3?100:null};
}
function setup() {
  let now=0;
  const turn=createTurnLifecycle({clock:()=>now});
  turn.begin();
  const receive=(at,view,busy=false)=>{now=at;turn.receive(view,{busy});return turn.snapshot('detailed');};
  receive(0,frame(0),true);
  return {turn,receive};
}

test('verified delta arriving during idle grace is immediately visible and retained',()=>{
  const {receive}=setup();
  receive(82000,frame(82));
  const fresh=receive(83000,frame(83,1));
  assert.equal(fresh.completed,1,'0/3 must become 1/3 even without visible Stop control');
  const settled=receive(87000,frame(87,1));
  assert.equal(settled.completed,1);
  assert.equal(settled.status,'interrupted');
});

test('verified delta after local interruption updates the three rows',()=>{
  const {receive}=setup();
  receive(82000,frame(82));
  const before=receive(85000,frame(85));
  assert.equal(before.status,'interrupted');
  assert.equal(before.completed,0);
  const fresh=receive(90000,frame(90,1));
  assert.equal(fresh.completed,1);
  assert.equal(fresh.tasks[0].status,'completed');
  const settled=receive(94000,frame(94,1));
  assert.equal(settled.completed,1);
  assert.equal(settled.elapsed,90);
  assert.equal(settled.status,'interrupted');
});

test('count-only progress arrives even if host remains idle',()=>{
  const {receive}=setup();
  const counted=frame(82);
  counted.tasks[0].count={done:1,total:4};
  receive(82000,counted);receive(85000,{...counted,elapsed:85});
  const fresh=frame(90);fresh.tasks[0].count={done:3,total:4};
  assert.deepEqual(receive(90000,fresh).tasks[0].count,{done:3,total:4});
});

test('clock-only polling does not revive an interrupted turn or inflate progress',()=>{
  const {receive}=setup();
  receive(82000,frame(82));const frozen=receive(85000,frame(85));
  assert.equal(frozen.status,'interrupted');
  assert.deepEqual(receive(180000,frame(180)),frozen);
});

test('late explicit terminal report is accepted and never reopened',()=>{
  const {receive}=setup();receive(82000,frame(82));receive(85000,frame(85));
  const final=receive(92000,frame(92,3,'ended'));
  assert.equal(final.status,'ended');assert.equal(final.completed,3);assert.equal(final.percent,100);
  assert.deepEqual(receive(180000,frame(180,1)),final);
});

test('new message retires old updates and late terminal reports',()=>{
  const {turn,receive}=setup();receive(82000,frame(82));receive(85000,frame(85));
  turn.begin();
  assert.equal(receive(90000,frame(90,1),true).tasks.length,0);
  assert.equal(receive(91000,frame(91,3,'ended'),true).tasks.length,0);
  assert.equal(receive(92000,frame(1,0,'running','new-turn-456'),true).turnId,'new-turn-456');
});

test('local interruption marks missing final report instead of claiming host cancellation',()=>{
  const {receive}=setup();receive(82000,frame(82));const frozen=receive(85000,frame(85));
  assert.equal(frozen.reportIncomplete,true);
  assert.equal(frozen.completed,0);
  const final=receive(92000,frame(92,1,'interrupted'));
  assert.equal(final.reportIncomplete,undefined);
  assert.equal(final.completed,1);
});

import { mountComposerProgress } from '../composer-progress.mjs';
function panelFixture(language) {
  const node = () => ({children:[],style:{},dataset:{},attributes:{},
    append(...children){this.children.push(...children);},
    replaceChildren(...children){this.children=children;},
    setAttribute(k,v){this.attributes[k]=v;},removeAttribute(k){delete this.attributes[k];},remove(){}});
  let panel;
  const composer={parentElement:{},ownerDocument:{createElement:node},before(p){panel=p;}};
  const renderer=mountComposerProgress(composer,{language});
  return {renderer,panel,label:()=>panel.children[0].children[0].textContent,
    time:()=>panel.children[0].children[1].textContent,bar:()=>panel.children[1].value};
}
for (const [language,missing,ended] of [
  ['en','Final report missing','Turn ended'],
  ['zh-TW','未收到結束回報','本輪已結束'],
]) {
  test(`renderer displays late verified rows and honest final-report status (${language})`,()=>{
    const {receive}=setup(), f=panelFixture(language);
    // The displayed clock reached 82s while the host was still busy.
    f.renderer.update(receive(82000,frame(82),true));
    f.renderer.update(receive(82001,frame(82)));
    f.renderer.update(receive(85000,frame(85)));
    assert.ok(f.label().startsWith(missing));
    assert.equal(f.time(),'1m22s');assert.equal(f.bar(),0);
    f.renderer.update(receive(90000,frame(90,1)));
    assert.equal(f.bar(),33);assert.equal(f.panel.children[2].children[0].dataset.status,'completed');
    f.renderer.update(receive(94000,frame(94,1)));
    assert.ok(f.label().startsWith(missing));assert.equal(f.bar(),33);assert.equal(f.time(),'1m30s');
    f.renderer.update(receive(96000,frame(96,3,'ended')));
    assert.ok(f.label().startsWith(ended));assert.equal(f.bar(),100);assert.equal(f.time(),'1m36s');
  });
}
