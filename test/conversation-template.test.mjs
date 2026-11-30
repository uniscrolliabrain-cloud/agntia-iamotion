import test from 'node:test';
import assert from 'node:assert/strict';
import {instantiateConversationTemplate as instantiate} from '../dist/factory/graphics/conversation/template-engine.js';
const tree=n=>({version:1,family:'tree',budgetMs:350,reducedMotion:false,slots:[{id:'root',role:'root',depth:0},...Array.from({length:n-1},(_,i)=>({id:'n'+i,role:'node',depth:1+i%3}))]});
test('tree morphology preserves slots and bounded arrival',()=>{
 for(const n of [3,12,40,128]){
  const input=tree(n),p=instantiate(input);
  assert.deepEqual(p.slots,input.slots.map(x=>x.id));
  assert.equal(p.discovery.length,n);
  assert.ok(p.arrival.durationMs<=350);
  assert.deepEqual(p,instantiate(input));
 }
});
test('reduced motion and zero budget preserve representation',()=>{
 for(const override of [{reducedMotion:true},{budgetMs:0}]){
  const p=instantiate({...tree(12),...override});
  assert.equal(p.arrival.cues.length,0);
  assert.equal(p.slots.length,12);
 }
});
test('editorial grouping and invalid morphology',()=>{
 const p=instantiate({version:1,family:'editorial',budgetMs:300,reducedMotion:false,slots:Array.from({length:9},(_,i)=>({id:'p'+i,role:i?'paragraph':'heading',depth:0}))});
 assert.equal(p.groupCount,3);
 assert.throws(()=>instantiate({...tree(3),slots:[{id:'n',role:'node',depth:1}]}),/INVALID_TREE_SLOT/);
});
