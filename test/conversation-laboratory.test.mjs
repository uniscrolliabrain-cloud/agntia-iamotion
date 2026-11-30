import test from 'node:test';
import assert from 'node:assert/strict';
import {createConversationSpecimen,specimenScrollTrace} from '../dist/factory/graphics/conversation/laboratory.js';
import {samplePerceptualField} from '../dist/factory/graphics/conversation/perceptual-core.js';
test('synthetic specimens cover six families and bounded morphologies',()=>{
 for(const n of [3,12,40,128]){
 const s=createConversationSpecimen(n);assert.equal(s.blocks.length,6);
 for(const b of s.blocks){assert.equal(b.plan.slots.length,n);assert.ok(b.plan.arrival.durationMs<=350);}
 assert.deepEqual(s,createConversationSpecimen(n));
 }
});
test('static specimens preserve slots',()=>{
 const s=createConversationSpecimen(40,true);
 assert.ok(s.blocks.every(b=>b.plan.slots.length===40&&b.plan.arrival.cues.length===0));
});
test('reverse scroll produces identical ornamental samples',()=>{
 const trace=specimenScrollTrace().map(x=>samplePerceptualField(x,0,1,{top:.15,bottom:.15}).intensity);
 assert.deepEqual(trace,[...trace].reverse());
});
