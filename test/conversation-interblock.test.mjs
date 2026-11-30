import test from 'node:test';
import assert from 'node:assert/strict';
import {planInterblockContinuity as plan} from '../dist/factory/graphics/conversation/interblock.js';
const block=(id,committedAtMs=0,family='editorial')=>({id,committedAtMs,family,intent:'explain',weight:3});
const input=blocks=>({version:1,blocks,budgetMs:300,reducedMotion:false});
test('ordered scenes share bounded rhythm and motifs',()=>{
 const p=plan(input([block('a'),block('b'),block('c',0,'tree')]));
 assert.equal(p[1].transition,'echo');assert.equal(p[2].transition,'bridge');
 assert.equal(p[2].previousId,'b');assert.ok(p.every(x=>x.delayMs+x.durationMs<=300));
 assert.deepEqual(p,plan(input([block('a'),block('b'),block('c',0,'tree')])));
});
test('late arrivals do not accumulate artificial delay',()=>{
 const p=plan(input([block('a'),block('b',1000)]));assert.equal(p[1].delayMs,0);
});
test('static policy and invalid order',()=>{
 const p=plan({...input([block('a'),block('b')]),reducedMotion:true});
 assert.ok(p.every(x=>x.durationMs===0&&x.delayMs===0&&x.transition==='static'));
 assert.throws(()=>plan(input([block('a',2),block('b',1)])),/NON_MONOTONIC/);
 assert.throws(()=>plan(input([block('a'),block('a')])),/DUPLICATE/);
});
