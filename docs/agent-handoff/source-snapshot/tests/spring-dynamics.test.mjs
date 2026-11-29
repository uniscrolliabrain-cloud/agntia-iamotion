import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSpringDynamics} from '../dist/index.js';
const initial={position:[0,0,0],velocity:[0,0,0],target:[1,2,3]};
for(const damping of [5,20,40])test('partition invariance '+damping,()=>{
 const p={mass:1,stiffness:100,damping,reducedMotion:false},a=createSpringDynamics(p,initial),b=createSpringDynamics(p,initial);
 const expected=a.sample(1000);b.advance(300);const actual=b.sample(1000);
 for(const key of ['position','velocity'])for(let i=0;i<3;i++)assert.ok(Math.abs(actual[key][i]-expected[key][i])<1e-8);
 const before=b.sample(500),after=b.retarget(500,[4,5,6]);assert.deepEqual(after.position,before.position);assert.deepEqual(after.velocity,before.velocity);
});
test('reduced motion snaps to target',()=>{
 const s=createSpringDynamics({mass:1,stiffness:100,damping:20,reducedMotion:true},initial);
 assert.deepEqual(s.retarget(100,[4,5,6]).position,[4,5,6]);
 assert.throws(()=>s.advance(99),/SPRING_TIME_DENIED/);
});
