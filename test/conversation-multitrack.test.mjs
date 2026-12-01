import test from 'node:test';
import assert from 'node:assert/strict';
import {createTemplateRegistry} from '../dist/factory/graphics/conversation/template-registry.js';
import {bindPrecompiledPlan} from '../dist/factory/graphics/conversation/precompiled-plan.js';
const a={schemaVersion:1,id:'multi',version:1,roles:['paragraph'],durationMs:160,staggerMs:40,budgetMs:200,maxSlots:12,tracks:[{role:'paragraph',property:'ornamental-opacity',offsetMs:0,durationMs:160},{role:'paragraph',property:'light-intensity',offsetMs:40,durationMs:120}]};
test('two channels per slot remain within budget',()=>{
 const r=createTemplateRegistry([a]),p=bindPrecompiledPlan(r,{templateId:'multi',templateVersion:1,slots:[{id:'p',role:'paragraph'},{id:'q',role:'paragraph'}],reducedMotion:false});
 assert.equal(p.arrival.cues.length,4);assert.equal(p.discovery.length,4);assert.ok(p.arrival.durationMs<=200);
});
test('duplicate channel rejected at registry load',()=>assert.throws(()=>createTemplateRegistry([{...a,tracks:[a.tracks[0],a.tracks[0]]}]),/INVALID_TEMPLATE_TRACK/));
