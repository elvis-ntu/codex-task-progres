import test from 'node:test';
import assert from 'node:assert/strict';
import { createDock, findComposer, findComposerEditor } from '../dist/web-extension/dock.mjs';

// Sanitized contract fixture: observed ID-less ProseMirror and all-DIV ancestry.
// Dimensions and button layout are representative, not a captured ChatGPT page.
function fixture() {
  const rect = (x, y, w, h) => ({ x, y, width: w, height: h, left: x, top: y, right: x+w, bottom: y+h });
  const doc = {
    defaultView: { innerWidth: 1200, innerHeight: 900, getComputedStyle: el => el.computed },
    createElement: tag => new Element(tag), querySelectorAll: selector => body.querySelectorAll(selector),
  };
  class Element {
    constructor(tag, bounds = rect(0,0,100,25), display = 'block') {
      this.tagName = tag.toUpperCase(); this.children = []; this.ownerDocument = doc;
      this.style = {}; this.dataset = {}; this.className = ''; this.attributes = {};
      this.bounds = bounds; this.computed = { display, flexDirection: 'column', visibility: 'visible' };
    }
    get classList() { return { contains: n => this.className.split(/\s+/).includes(n), add: n => { this.className += ' ' + n; } }; }
    get previousElementSibling() { return this.parentElement?.children[this.parentElement.children.indexOf(this)-1] ?? null; }
    getBoundingClientRect() { return this.hidden ? rect(0,0,0,0) : this.bounds; }
    getAttribute(name) { return this.attributes[name] ?? null; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener() {}
    matches(selector) {
      return selector.split(',').some(raw => {
        let s = raw.trim();
        const tag = s.match(/^[a-zA-Z][\w-]*/)?.[0];
        if (tag && this.tagName !== tag.toUpperCase()) return false;
        const id = s.match(/#([\w-]+)/)?.[1];
        if (id && this.getAttribute('id') !== id) return false;
        for (const [,cls] of s.matchAll(/\.([\w-]+)/g)) if (!this.classList.contains(cls)) return false;
        for (const [,name,op,value] of s.matchAll(/\[([\w-]+)(?:(\^?=)"([^"]*)")?\]/g)) {
          const attr = this.getAttribute(name);
          if (op === '=' ? attr !== value : op === '^=' ? !attr?.startsWith(value) : attr === null) return false;
        }
        return true;
      });
    }
    querySelectorAll(selector) { return this.children.flatMap(el => [...(el.matches(selector) ? [el] : []), ...el.querySelectorAll(selector)]); }
    closest(selector) { for (let e=this; e; e=e.parentElement) if (e.matches(selector)) return e; return null; }
    append(...nodes) { for (const n of nodes) { n.remove(); n.parentElement=this; this.children.push(n); } }
    before(node) { node.remove(); const p=this.parentElement; node.parentElement=p; p.children.splice(p.children.indexOf(this),0,node); }
    remove() { if (this.parentElement) this.parentElement.children.splice(this.parentElement.children.indexOf(this),1); this.parentElement=null; }
    replaceChildren(...nodes) { for (const n of [...this.children]) n.remove(); this.append(...nodes); }
  }
  const body = new Element('body',rect(0,0,1200,900));
  const dockHost = new Element('div',rect(160,600,880,300),'flex'); body.append(dockHost);
  function composer({ legacy=false, controls=true, dialog=false } = {}) {
    const outer = new Element(legacy ? 'form' : 'div',rect(180,760,840,100));
    const cluster = new Element('div',rect(180,760,840,100),'flex'); cluster.computed.flexDirection='row';
    const group = new Element('div',rect(230,770,700,42));
    const contents = new Element('div',rect(0,0,0,0),'contents');
    const presentation = new Element('div',rect(230,770,700,42)); presentation.setAttribute('role','presentation');
    const input = new Element('div',rect(230,770,700,42)); input.className='ProseMirror'; input.setAttribute('role','textbox'); input.setAttribute('contenteditable','true');
    if (legacy) input.setAttribute('id','prompt-textarea');
    presentation.append(input); contents.append(presentation); group.append(contents); cluster.append(group); outer.append(cluster);
    if (controls) { outer.append(new Element('button',rect(195,817,30,30)),new Element('button',rect(950,817,30,30))); }
    if (dialog) outer.setAttribute('role','dialog');
    dockHost.append(outer);
    return { outer, input };
  }
  return { doc, dockHost, composer, panel: () => dockHost.children.find(n=>n.classList.contains('ctp-extension-dock')) };
}
const idle = { turnId:'idle',status:'unpaired',elapsed:0,tasks:[],completed:0,hasUnknown:false,percent:null };
const done = { turnId:'turn',status:'ended',elapsed:10,tasks:[{title:'Verified',status:'completed',count:{done:1,total:1}}],completed:1,hasUnknown:false,percent:100 };

test('ID-less ProseMirror mounts directly before the composer with no form or testid', () => {
  const f=fixture(), {outer,input}=f.composer();
  assert.equal(f.doc.querySelectorAll('#prompt-textarea').length,0);
  assert.equal(findComposer(f.doc),outer);
  assert.equal(findComposerEditor(f.doc),input);
  const dock=createDock(f.doc); dock.update(idle);
  assert.equal(outer.previousElementSibling,f.panel());
  assert.equal(f.panel().hidden,false);
  assert.equal(dock.diagnostic().kind,'semantic-root');
  assert.equal(dock.diagnostic().mounted,true);
  assert.equal(dock.diagnostic().visible,true);
  assert.ok(dock.diagnostic().trace.every(item => !('class' in item) && !('text' in item)));
  assert.equal(f.panel().children[1].hidden,true);
  dock.update(done); assert.equal(f.panel().children[1].value,100);
});

test('legacy form still mounts, and panel is recreated with last snapshot', () => {
  const f=fixture(), first=f.composer({legacy:true}), dock=createDock(f.doc);
  dock.update(done); assert.equal(first.outer.previousElementSibling,f.panel());
  first.outer.remove(); const next=f.composer(); dock.ensure();
  assert.equal(next.outer.previousElementSibling,f.panel());
  assert.equal(f.panel().children[1].value,100);
  f.panel().remove(); dock.ensure();
  assert.equal(next.outer.previousElementSibling,f.panel());
  assert.equal(f.dockHost.children.length,2);
});

test('exclude dialog editors; reject ambiguous editors and a textbox without controls', () => {
  const f=fixture(), dialog=f.composer({dialog:true}), real=f.composer();
  assert.equal(findComposer(f.doc),real.outer);
  const other=f.composer(); assert.equal(findComposer(f.doc),null);
  other.outer.remove(); real.outer.remove(); assert.equal(findComposer(f.doc),null);
  dialog.outer.remove(); f.composer({controls:false}); assert.equal(findComposer(f.doc),null);
});


test('setup notice and completed progress survive host composer replacement', () => {
  const f=fixture(), first=f.composer(), dock=createDock(f.doc);
  const notice={text:'Paired',label:'Prepare',disabled:false,action:()=>{}};
  dock.update(idle,notice);
  assert.equal(f.panel().children[3].hidden,false);
  first.outer.remove();
  const next=f.composer(); dock.ensure();
  assert.equal(next.outer.previousElementSibling,f.panel());
  assert.equal(f.panel().children[3].hidden,false);
  dock.update(done);
  assert.equal(f.panel().children[1].value,100);
  assert.equal(f.panel().children[3].hidden,true);
  dock.dispose();
  dock.ensure();
  assert.equal(f.panel(),undefined);
});
