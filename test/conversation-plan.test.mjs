import test from 'node:test';
import assert from 'node:assert/strict';
import {createConversationSpecimen} from '../dist/factory/graphics/conversation/laboratory.js';
import {createConversationCinematicSession} from '../dist/factory/graphics/conversation/session.js';
test('all six families admitted by common session',()=>{
 const s=createConversationCinematicSession();
 for(const b of createConversationSpecimen(12).blocks){
 const anchors=new Map(b.plan.slots.map((id,i)=>[id,i*10]));
 assert.equal(s.admit(b.id,1,b.input,anchors,b.committedAtMs),true);
 }
 assert.equal(s.tick(1000).frames.size,6);s.dispose();
});
