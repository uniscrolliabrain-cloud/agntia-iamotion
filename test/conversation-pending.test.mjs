import test from 'node:test';
import assert from 'node:assert/strict';
import {createConversationOrchestrator} from '../dist/factory/graphics/conversation/orchestrator.js';
test('delayed cue survives empty frame and settles',()=>{
 const o=createConversationOrchestrator();
 o.admit({sceneId:'a',generation:1,committedAtMs:100,visible:true,cues:[{id:'c',slot:'s',property:'ornamental-opacity',priority:1,after:[],offsetMs:50,startMs:50,endMs:150,durationMs:100}]});
 assert.equal(o.sample(120).samples.length,0);assert.equal(o.hasPending(),true);
 assert.equal(o.sample(200).samples[0].progress,.5);
 o.sample(250);assert.equal(o.hasPending(),false);
});
