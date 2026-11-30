import test from 'node:test';
import assert from 'node:assert/strict';
import {effectPresets,sampleConversationEffect} from '../dist/factory/graphics/conversation/effects.js';
import {instantiateExtendedTemplate} from '../dist/factory/graphics/conversation/extended-templates.js';
test('all presets settle and reduced motion removes transforms',()=>{
 for(const p of Object.values(effectPresets)){
  const end=sampleConversationEffect(p,1),reduced=sampleConversationEffect(p,0,true);
  assert.equal(end.ornamentalOpacity,1);assert.equal(end.translateYPx,0);
  assert.equal(reduced.scale,1);assert.equal(reduced.lightIntensity,0);
  assert.deepEqual(sampleConversationEffect(p,.5),sampleConversationEffect(p,.5));
 }
});
test('four families preserve slots and budget',()=>{
 for(const [family,role] of [['comparison','column'],['table','row'],['bars','bar'],['process','step']]){
  const slots=Array.from({length:40},(_,i)=>({id:'s'+i,role,group:i}));
  const input={version:1,family,slots,budgetMs:300,reducedMotion:false};
  const p=instantiateExtendedTemplate(input);assert.equal(p.slots.length,40);assert.ok(p.arrival.durationMs<=300);
  assert.equal(instantiateExtendedTemplate({...input,reducedMotion:true}).arrival.cues.length,0);
 }
});
test('invalid family and progress rejected',()=>{
 assert.throws(()=>sampleConversationEffect(effectPresets['data-clarity'],NaN));
 assert.throws(()=>instantiateExtendedTemplate({version:1,family:'bars',slots:[{id:'a',role:'row',group:0}],budgetMs:300,reducedMotion:false}));
});
