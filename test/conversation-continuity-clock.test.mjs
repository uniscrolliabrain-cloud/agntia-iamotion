import test from 'node:test';
import assert from 'node:assert/strict';
import {createContinuityClock} from '../dist/factory/graphics/conversation/continuity-clock.js';
test('burst delay is bounded and reset isolates responses',()=>{
 const c=createContinuityClock();
 assert.equal(c.admit('a','editorial',0).delayMs,0);
 assert.equal(c.admit('b','tree',0).delayMs,35);
 for(let i=0;i<20;i++)assert.ok(c.admit('b'+i,'tree',0).delayMs<=80);
 c.reset();assert.equal(c.admit('z','tree',0).delayMs,0);
});
