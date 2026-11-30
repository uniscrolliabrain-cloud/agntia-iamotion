import test from 'node:test';
import assert from 'node:assert/strict';
import {createConversationOrchestrator} from '../dist/factory/graphics/conversation/orchestrator.js';
import {compileConversationScore} from '../dist/factory/graphics/conversation/score-compiler.js';
const cues=compileConversationScore({version:1,slots:['a'],budgetMs:100,cues:[{id:'a',slot:'a',property:'ornamental-opacity',durationMs:100,offsetMs:0,after:[],priority:1}]}).cues;
const scene=(sceneId,generation=1,visible=true)=>({sceneId,generation,visible,committedAtMs:0,cues});
test('arrival monotonic and generation fencing',()=>{
 const o=createConversationOrchestrator();assert.equal(o.admit(scene('a')),true);
 assert.equal(o.sample(50).samples[0].progress,.5);
 assert.equal(o.cancel('a',0),false);assert.equal(o.cancel('a',1),true);
 assert.equal(o.admit(scene('a')),false);assert.equal(o.admit(scene('a',2)),true);
 assert.throws(()=>o.sample(49),/NON_MONOTONIC/);
});
test('budget degradation does not replay',()=>{
 const o=createConversationOrchestrator(1);o.admit(scene('a'));o.admit(scene('b'));
 const p=o.sample(50);assert.deepEqual(p.degradedScenes,['b']);
 assert.equal(p.samples.find(x=>x.sceneId==='b').progress,1);
 assert.ok(o.sample(60).samples.every(x=>x.sceneId!=='b'));
});
test('offscreen and reduced motion settle',()=>{
 const o=createConversationOrchestrator();o.admit(scene('a',1,false));o.admit(scene('b'));
 assert.ok(o.sample(0,true).samples.every(x=>x.progress===1));
 assert.equal(o.sample(10).samples.length,0);
});
