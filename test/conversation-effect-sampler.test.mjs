import test from 'node:test';
import assert from 'node:assert/strict';
import {compileConversationEffect,effectPresets,sampleConversationEffect} from '../dist/factory/graphics/conversation/effects.js';
test('compiled sampler matches validated reference and isolates source',()=>{
 for(const preset of Object.values(effectPresets)){
 const input={...preset},sample=compileConversationEffect(input);
 input.liftPx=24;
 for(const p of [0,.15,.5,1])for(const reduced of [true,false])assert.deepEqual(sample(p,reduced),sampleConversationEffect(preset,p,reduced));
 }
});
