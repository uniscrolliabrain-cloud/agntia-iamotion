import test from 'node:test';
import assert from 'node:assert/strict';
import {createConversationCinematicSession} from '../dist/factory/graphics/conversation/session.js';
const input={version:1,family:'editorial',slots:[{id:'a',role:'heading',depth:0}],budgetMs:300,reducedMotion:false};
const anchors=new Map([['a',50]]),field={top:.15,bottom:.15};
test('session transfers ownership and fences stale revisions',()=>{
 const s=createConversationCinematicSession();
 assert.equal(s.admit('s',1,input,anchors,0),true);
 assert.equal(s.tick(80).frames.get('s').samples[0].progress,.5);
 assert.equal(s.discover('s',1,0,100,field,0).samples[0].progress,.5);
 assert.equal(s.tick(100).frames.get('s').owner,'discovery');
 assert.equal(s.admit('s',1,input,anchors,100),false);
 assert.equal(s.admit('s',2,input,anchors,100),true);
 assert.equal(s.discover('s',1,0,100,field),null);
});
test('reduced motion and lifecycle',()=>{
 const s=createConversationCinematicSession();
 s.admit('s',1,{...input,reducedMotion:true},anchors,0);
 assert.equal(s.tick(0).frames.get('s').samples[0].progress,1);
 assert.equal(s.remove('s',0),false);
 assert.equal(s.remove('s',1),true);
 assert.equal(s.tick(1).frames.size,0);
 s.dispose();s.dispose();assert.throws(()=>s.tick(2),/SESSION_DISPOSED/);
});
test('missing anchor does not admit scene',()=>{
 const s=createConversationCinematicSession();
 assert.throws(()=>s.admit('s',1,input,new Map(),0),/MISSING_ANCHOR/);
 assert.equal(s.tick(0).frames.size,0);
});
