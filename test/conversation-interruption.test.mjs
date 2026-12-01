import test from 'node:test';
import assert from 'node:assert/strict';
import {createConversationCinematicSession} from '../dist/factory/graphics/conversation/session.js';
import {createConversationOrchestrator} from '../dist/factory/graphics/conversation/orchestrator.js';
test('settle cancels only matching generation',()=>{
 const s=createConversationCinematicSession(),input={version:1,family:'editorial',slots:[{id:'p',role:'paragraph',depth:0}],budgetMs:350,reducedMotion:false};
 s.admit('a',2,input,new Map([['p',100]]),0);
 assert.equal(s.settle('a',1),null);assert.equal(s.hasPendingArrival(),true);
 assert.equal(s.settle('a',2).owner,'static');assert.equal(s.hasPendingArrival(),false);
 s.dispose();
});
test('malformed compiled timing rejected',()=>{
 const o=createConversationOrchestrator();
 assert.throws(()=>o.admit({sceneId:'a',generation:1,committedAtMs:0,visible:true,cues:[{id:'c',slot:'p',property:'ornamental-opacity',priority:1,after:[],offsetMs:0,startMs:0,endMs:99,durationMs:100}]}),/INVALID_COMPILED_CUE/);
});
