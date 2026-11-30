import test from 'node:test';
import assert from 'node:assert/strict';
import {createConversationCinematicSession} from '../dist/factory/graphics/conversation/session.js';
test('sparse ticks omit settled scenes without losing snapshot',()=>{
 const s=createConversationCinematicSession();
 const input={version:1,family:'editorial',slots:[{id:'p',role:'paragraph',depth:0}],budgetMs:350,reducedMotion:false};
 assert.equal(s.admit('a',1,input,new Map([['p',100]]),0),true);
 s.tick(200,false,true);
 assert.equal(s.tick(300,false,true).frames.size,0);
 assert.equal(s.snapshot('a',1).samples[0].progress,1);
 assert.equal(s.snapshot('a',2),null);s.dispose();
});
