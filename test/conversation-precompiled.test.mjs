import test from 'node:test';
import assert from 'node:assert/strict';
import {createTemplateRegistry} from '../dist/factory/graphics/conversation/template-registry.js';
import {bindPrecompiledPlan} from '../dist/factory/graphics/conversation/precompiled-plan.js';
import {createConversationCinematicSession} from '../dist/factory/graphics/conversation/session.js';
const registry=createTemplateRegistry([{schemaVersion:1,id:'editorial',version:1,roles:['paragraph'],durationMs:160,staggerMs:40,budgetMs:350,maxSlots:40}]);
const input={templateId:'editorial',templateVersion:1,slots:[{id:'p',role:'paragraph'}],reducedMotion:false};
test('cached binding is isolated and exact version',()=>{
 const a=bindPrecompiledPlan(registry,input);assert.equal(a.arrival.cues.length,1);
 a.arrival.cues[0].startMs=99;assert.equal(bindPrecompiledPlan(registry,input).arrival.cues[0].startMs,0);
 assert.equal(bindPrecompiledPlan(registry,{...input,templateVersion:2}).reducedMotion,true);
});
test('session admits registry reference',()=>{
 const s=createConversationCinematicSession(64,registry);
 assert.equal(s.admit('a',1,input,new Map([['p',100]]),0),true);
 assert.ok(s.tick(200).frames.has('a'));s.dispose();
});
