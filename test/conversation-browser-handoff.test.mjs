import test from 'node:test';
import assert from 'node:assert/strict';
import {createConversationBrowserAdapter} from '../dist/factory/graphics/conversation/browser-adapter.js';
function fixture(){
 let time=0,id=0;
 const queue=new Map(),values=new Map();
 function eventTarget(){const events=new Map();return {addEventListener(k,f){events.set(k,f);},removeEventListener(k){events.delete(k);},emit(k){events.get(k)?.();},events};}
 const media={...eventTarget(),matches:false};
 const win={...eventTarget(),innerHeight:100,performance:{now:()=>time},matchMedia:()=>media,requestAnimationFrame(f){queue.set(++id,f);return id;},cancelAnimationFrame(i){queue.delete(i);}};
 const el={style:{setProperty(k,v){values.set(k,v);},removeProperty(k){values.delete(k);}},getBoundingClientRect:()=>({top:-10,bottom:10,height:20})};
 const root={...eventTarget(),ownerDocument:{defaultView:win},clientTop:0,clientHeight:100,contains:x=>x===el,getBoundingClientRect:()=>({top:0,bottom:100,height:100})};
 function step(t){time=t;const batch=[...queue.values()];queue.clear();for(const f of batch)f(t);}
 return {root,el,win,media,step,queue,values,progress:()=>Number(values.get('--ag-conversation-ornamental-opacity'))};
}
const input={version:1,family:'editorial',slots:[{id:'a',role:'heading',depth:0}],budgetMs:350,reducedMotion:false};
test('adapter schedules gradual handoff, settles and stops RAF without another scroll',()=>{const f=fixture(),a=createConversationBrowserAdapter(f.root);a.admit('scene',1,input,new Map([['a',f.el]]));f.step(80);assert.equal(f.progress(),.5);f.root.emit('scroll');f.step(80);assert.equal(f.progress(),.5);assert.equal(f.queue.size,1);f.step(140);assert.equal(f.progress(),.25);f.step(200);assert.equal(f.progress(),0);assert.equal(f.queue.size,0);a.dispose();assert.equal(f.values.size,0);assert.equal(f.root.events.size,0);});
test('removal and disposal cancel pending transition and clear owned styles',()=>{const f=fixture(),a=createConversationBrowserAdapter(f.root);a.admit('scene',1,input,new Map([['a',f.el]]));f.step(80);f.root.emit('scroll');f.step(80);assert.equal(a.remove('scene',0),false);assert.equal(a.remove('scene',1),true);f.step(140);assert.equal(f.values.size,0);assert.equal(f.queue.size,0);a.dispose();assert.equal(f.win.events.size,0);assert.equal(f.media.events.size,0);});
test('reduced motion preference interrupts handoff and leaves no pending animation',()=>{const f=fixture(),a=createConversationBrowserAdapter(f.root);a.admit('scene',1,input,new Map([['a',f.el]]));f.step(80);f.root.emit('scroll');f.step(80);f.media.matches=true;f.media.emit('change');f.step(90);assert.equal(f.progress(),1);assert.equal(f.values.get('--ag-conversation-effect-lift'),'0px');assert.equal(f.values.get('--ag-conversation-effect-light'),'0');assert.equal(f.queue.size,0);a.dispose();});
